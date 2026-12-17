import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";

const A = window.W3API;
const $ = s => document.querySelector(s);
const W = () => A.st();

/* ================= postup ================= */
const FAZY = ["Doska na stole", "Skrinka", "Napájanie", "Predný panel", "Zapnutie"];
const IT = [
  { id: "cpu", n: "Procesor AMD Ryzen 7", d: "Pätica AM5. Procesor sa vkladá bez tlaku, sám zapadne. Zlatý trojuholník na procesore musí byť pri trojuholníku na pätici. Otočíš ho tlačidlom, klávesom R alebo kliknutím na procesor na stole.", t: ["SOCKET"], f: 0, rot: 1 },
  { id: "cool", n: "Chladič s nanesenou pastou", d: "Vežový chladič s ventilátorom. Pasta je už nanesená.", t: ["SOCKET"], f: 0, pre: ["cpu", "lever"] },
  { id: "ram", n: "2× pamäť DDR5 16 GB", d: "Dva rovnaké moduly. Ktoré sloty použiť pri dvoch kusoch, hovorí manuál dosky.", t: ["DIMM_A2", "DIMM_B2"], f: 0, cnt: 2 },
  { id: "m2", n: "SSD disk M.2 NVMe", d: "Malý disk, ktorý ide priamo do dosky.", t: ["M2"], f: 0 },
  { id: "mb", n: "Základná doska", d: "Keď sú na doske procesor, chladič, pamäte a disk, vlož ju do skrinky na distančné stĺpiky.", t: ["MB_CASE"], f: 1, pre: ["cpu", "lever", "cool", "ram", "m2"] },
  { id: "gpu", n: "Grafická karta", d: "Dvojslotová grafika s 8-pin napájaním.", t: ["PCIE1"], f: 1, pre: ["mb"] },
  { id: "psu", n: "Zdroj 750 W", d: "ATX zdroj, montuje sa dole do skrinky.", t: ["PSU"], f: 1 },
  { id: "atx", n: "24-pin ATX kábel", d: "Hlavné napájanie dosky zo zdroja.", t: ["ATX_PWR"], f: 2, pre: ["psu", "mb"] },
  { id: "eps", n: "8-pin EPS kábel (CPU)", d: "Napájanie procesora zo zdroja. Na konektore býva nápis CPU.", t: ["CPU_PWR1"], f: 2, pre: ["psu", "mb"] },
  { id: "pcie", n: "8-pin PCIe kábel (6+2)", d: "Napájanie grafickej karty zo zdroja. Na konektore býva nápis PCIe alebo VGA.", t: ["GPU_PWR"], f: 2, pre: ["psu", "gpu"] },
  { id: "cfan", n: "Kábel ventilátora chladiča", d: "4-pin kábel z ventilátora na chladiči procesora.", t: ["CPU_FAN"], f: 2, pre: ["cool"] },
  { id: "sfan", n: "Kábel predného ventilátora", d: "3-pin kábel zo spodného predného ventilátora skrinky.", t: ["SYS_FAN1"], f: 2, pre: ["mb"] },
  { id: "usb", n: "USB 3.0 kábel (19-pin)", d: "Z USB portov hore na skrinke.", t: ["USB3_1"], f: 3, pre: ["mb"] },
  { id: "hda", n: "HD Audio kábel", d: "Z konektora na slúchadlá a mikrofón hore na skrinke.", t: ["HD_AUDIO"], f: 3, pre: ["mb"] },
  { id: "pwr", n: "POWER SW", d: "Tlačidlo zapnutia na skrinke. Na polarite nezáleží.", t: ["F_PWR"], f: 3, pre: ["mb"] },
  { id: "rst", n: "RESET SW", d: "Tlačidlo reštartu na skrinke. Na polarite nezáleží.", t: ["F_RST"], f: 3, pre: ["mb"] },
  { id: "pl+", n: "POWER LED +", d: "Kontrolka zapnutia, kladný vodič.", t: ["F_PL+"], f: 3, pre: ["mb"] },
  { id: "pl-", n: "POWER LED −", d: "Kontrolka zapnutia, záporný vodič.", t: ["F_PL-"], f: 3, pre: ["mb"] },
  { id: "hd+", n: "HDD LED +", d: "Kontrolka činnosti disku, kladný vodič.", t: ["F_HD+"], f: 3, pre: ["mb"] },
  { id: "hd-", n: "HDD LED −", d: "Kontrolka činnosti disku, záporný vodič.", t: ["F_HD-"], f: 3, pre: ["mb"] }
];
export const KROKY = 23;
const key = (it, tg) => it.cnt ? it.id + "_" + tg : it.id;
const itDone = it => it.cnt ? it.t.every(tg => W().done[key(it, tg)]) : !!W().done[it.id];
const isDone = id => id === "lever" || id === "on" ? !!W().done[id] : itDone(IT.find(i => i.id === id));
const allParts = () => IT.every(itDone) && W().done.lever;

/* ================= pomocné ================= */
let R, scene, cam, ctl, ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let targets = {}, sel = null, hover = null, dirty = true, tween = null, mbTween = null, spin = [], rings = [], blink = 0, blinkT = null, ledMat;
let MB, matObj = {}, mounted = {};
const DESK = -29.4, MATY = -29.1;
const MB_MAT = { p: new THREE.Vector3(-50, MATY + 0.45, 12), r: new THREE.Euler(-Math.PI / 2, 0, 0) };
const B = (u, v, z = 0) => new THREE.Vector3(u - 12.2, 15.25 - v, z);   // súradnice na doske (lokálne)
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (c, m = 0.2, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
function box(w, h, d, m, p, parent = scene) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === "object" ? m : mat(m));
  o.position.copy(p); parent.add(o); return o;
}
function cyl(r, h, m, p, parent = scene, seg = 32) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), typeof m === "object" ? m : mat(m));
  o.position.copy(p); parent.add(o); return o;
}
function tex(w, h, draw, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
const meshTex = rep => tex(64, 64, (g, w, h) => {
  g.fillStyle = "#20252b"; g.fillRect(0, 0, w, h); g.fillStyle = "#07090b";
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.beginPath(); g.arc(16 + x * 32, 16 + y * 32, 10, 0, 7); g.fill(); g.beginPath(); g.arc(x * 32, y * 32 + 32, 10, 0, 7); g.fill(); }
}, rep);

/* ================= modely ================= */
function fan(size, frameCol = "#16191d", bladeCol = "#2b3138") {
  const g = new THREE.Group(), s = size / 2, rr = 0.8;
  const sh = new THREE.Shape();
  sh.moveTo(-s + rr, -s); sh.lineTo(s - rr, -s); sh.quadraticCurveTo(s, -s, s, -s + rr); sh.lineTo(s, s - rr); sh.quadraticCurveTo(s, s, s - rr, s);
  sh.lineTo(-s + rr, s); sh.quadraticCurveTo(-s, s, -s, s - rr); sh.lineTo(-s, -s + rr); sh.quadraticCurveTo(-s, -s, -s + rr, -s);
  const hole = new THREE.Path(); hole.absarc(0, 0, s - 0.45, 0, Math.PI * 2, true); sh.holes.push(hole);
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => { const p = new THREE.Path(); p.absarc(a * (s - 0.65), b * (s - 0.65), 0.22, 0, Math.PI * 2, true); sh.holes.push(p); });
  const fg = new THREE.ExtrudeGeometry(sh, { depth: 2.5, bevelEnabled: false, curveSegments: 24 }); fg.translate(0, 0, -1.25);
  g.add(new THREE.Mesh(fg, mat(frameCol, 0.1, 0.75)));
  for (let i = 0; i < 4; i++) { const a = box(s * 1.3, 0.35, 0.4, frameCol, V(0, 0, -1.05), g); a.geometry.translate(s * 0.65, 0, 0); a.rotation.z = Math.PI / 4 + i * Math.PI / 2; }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(s - 0.5, 0.12, 8, 48), new THREE.MeshStandardMaterial({ color: "#30363d", emissive: "#000" }));
  ring.position.z = 1.22; g.add(ring); rings.push(ring);
  const rot = new THREE.Group(); g.add(rot);
  const hub = cyl(size * 0.17, 1.9, mat("#1d2126", 0.2, 0.6), V(0, 0, 0.1), rot); hub.rotation.x = Math.PI / 2;
  const cap = cyl(size * 0.13, 0.05, mat("#3d444d", 0.3, 0.5), V(0, 0, 1.08), rot); cap.rotation.x = Math.PI / 2;
  const r0 = size * 0.15, r1 = s - 0.65;
  const bs = new THREE.Shape(); bs.moveTo(r0, -0.9); bs.quadraticCurveTo((r0 + r1) / 2, -1.9, r1, -1.4); bs.quadraticCurveTo(r1 + 0.2, 0.4, r1 - 0.3, 1.6); bs.quadraticCurveTo((r0 + r1) / 2, 0.9, r0, 0.9); bs.lineTo(r0, -0.9);
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.1, bevelEnabled: false, curveSegments: 8 });
  const bm = new THREE.MeshStandardMaterial({ color: bladeCol, metalness: 0.1, roughness: 0.55, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(bg, bm); b.rotation.order = "ZYX"; b.rotation.set(0.42, 0, i * Math.PI * 2 / 7); rot.add(b); }
  spin.push(rot); return g;
}
function tri(parent, x, y, z, s, col = "#e3b341") {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s, 0); sh.lineTo(0, s); sh.lineTo(0, 0);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: col, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
  m.position.set(x, y, z); parent.add(m); return m;
}
function mkCPU() {     // v rovine xy, horná strana +z, trojuholník vľavo dole
  const g = new THREE.Group();
  box(4, 4, 0.25, mat("#3a6b3a", 0.2, 0.6), V(0, 0, 0.12), g);
  box(3.6, 3.6, 0.22, mat("#c9d0d8", 0.9, 0.28), V(0, 0, 0.36), g);
  tri(g, -1.92, -1.92, 0.5, 0.8); return g;
}
function mkCooler() {  // stojí na +z
  const g = new THREE.Group(), cu = mat("#b87333", 0.85, 0.3);
  box(4.2, 4.2, 1.2, cu, V(0, 0, 0.6), g);
  for (let i = 0; i < 4; i++) { const p = cyl(0.3, 11, cu, V(-1.2 + i * 0.8, 0, 6.2), g, 12); p.rotation.x = Math.PI / 2; }
  const fins = mat("#c9d1d9", 0.85, 0.32);
  for (let i = 0; i < 26; i++) box(4.6, 12, 0.12, fins, V(0, 0, 3.5 + i * 0.38), g);
  box(4.8, 12.2, 0.5, mat("#2d333b", 0.6, 0.4), V(0, 0, 13.6), g);
  const f = fan(12); f.rotation.y = -Math.PI / 2; f.position.set(-3.7, 0, 8.4); g.add(f);
  return g;
}
function mkRAM() {     // stojí, dlhá strana y, výška z
  const g = new THREE.Group();
  box(0.18, 13.3, 3.0, mat("#0f5132", 0.2, 0.6), V(0, 0, 1.6), g);
  box(0.4, 13.3, 3.2, mat("#23282e", 0.7, 0.35), V(0, 0, 2.1), g);
  box(0.42, 13.3, 0.35, mat("#d29922", 0.4, 0.4), V(0, 0, 3.75), g);
  box(0.2, 13.0, 0.25, mat("#e3b341", 0.9, 0.3), V(0, 0, 0.15), g);
  return g;
}
function mkM2() {
  const g = new THREE.Group();
  box(8, 2.2, 0.15, mat("#0f5132", 0.2, 0.6), V(0, 0, 0.08), g);
  box(2.2, 1.5, 0.15, mat("#111", 0.3, 0.5), V(-1.6, 0, 0.22), g);
  box(1.2, 1.5, 0.15, mat("#111", 0.3, 0.5), V(1.4, 0, 0.22), g);
  box(0.4, 2.0, 0.1, mat("#e3b341", 0.9, 0.3), V(-3.9, 0, 0.1), g);
  return g;
}
function mkGPU() {     // vycentrované, ventilátory na -y, konektor hore (+y), doska na -z
  const g = new THREE.Group();
  box(29, 3.8, 12, mat("#262b31", 0.5, 0.45), V(0, 0.4, 0), g);
  box(28.6, 0.3, 11.6, mat("#1a1d21", 0.4, 0.5), V(0, -1.65, 0), g);
  box(29, 0.15, 12, mat("#3d444d", 0.7, 0.35), V(0, 2.35, 0), g);
  box(29.2, 0.4, 0.4, mat("#ff7a2f", 0.3, 0.5), V(0, 1.9, 6.05), g);
  box(0.35, 4.6, 12.6, mat("#aeb6bf", 0.85, 0.3), V(-14.7, 0.1, 0), g);
  box(8.9, 0.8, 0.3, mat("#e3b341", 0.9, 0.3), V(-8, 1.9, -6.1), g);
  [-8.2, 0.6, 9.4].forEach(x => { const f = fan(8.4, "#1a1d21", "#30363d"); f.scale.z = 0.5; f.rotation.x = Math.PI / 2; f.position.set(x, -1.9, 0); g.add(f); });
  const pw = box(2.2, 0.9, 1.2, mat("#0a0a0a", 0.1, 0.7), V(9.8, 2.7, 4.6), g); g.userData.pw = pw;
  return g;
}
function mkPSU() {
  const g = new THREE.Group(), s = mat("#1c2026", 0.5, 0.5);
  box(15, 8.6, 14, [s, s, new THREE.MeshStandardMaterial({ map: meshTex([5, 5]), metalness: 0.5, roughness: 0.5 }), s, s, s], V(0, 0, 0), g);
  box(0.2, 6.5, 11, mat("#0b0d10", 0.2, 0.7), V(7.55, 0, 0), g);
  [[-1.5, 2], [1.5, 2], [-1.5, -1], [1.5, -1]].forEach(([y, z]) => box(0.3, 1.2, 1.8, "#000", V(7.6, y, z), g));
  box(0.3, 2.5, 3.5, "#111", V(-7.6, 1.5, 3), g); box(0.32, 1.1, 1.8, "#c93c37", V(-7.65, -1.6, 3), g);
  const lab = tex(256, 128, (c, w, h) => { c.fillStyle = "#2a3038"; c.fillRect(0, 0, w, h); c.fillStyle = "#e6edf3"; c.font = "bold 40px sans-serif"; c.fillText("750 W", 20, 60); c.font = "22px sans-serif"; c.fillStyle = "#8b949e"; c.fillText("80+ GOLD  ATX 3.1", 20, 100); });
  const l = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ map: lab })); l.position.set(0, 0, 7.01); g.add(l);
  return g;
}

function boardTexture() {
  return tex(24.4 * 40, 30.5 * 40, (g, W2, H) => {
    const s = 40;
    g.fillStyle = "#232a31"; g.fillRect(0, 0, W2, H);
    g.strokeStyle = "#2b333b"; g.lineWidth = 3;
    for (let i = 0; i < 40; i++) { g.beginPath(); const y = 40 + i * 29; g.moveTo(0, y); g.lineTo(W2 * (0.3 + (i % 5) / 8), y); g.lineTo(W2 * (0.35 + (i % 5) / 8), y + 20); g.stroke(); }
    g.fillStyle = "#d8dee4"; g.font = `bold ${0.42 * s}px Consolas, monospace`;
    const L = (t, u, v, al = "left") => { g.textAlign = al; g.fillText(t, u * s, v * s); };
    L("CPU_PWR1", 3, 0.55); L("CPU_FAN", 12.3, 0.55); L("ATX_PWR", 23.9, 5.8, "right"); L("USB3_1", 23.9, 14.4, "right");
    L("M.2_1", 9, 16); L("PCIEX16_1", 4, 18.9); L("PCIEX16_2", 4, 25.4); L("SYS_FAN1", 11, 28.9); L("HD_AUDIO", 1, 28.9);
    L("F_PANEL", 16.4, 29.0, "right"); L("AM5", 11, 4.9, "center");
    g.fillStyle = "#e6edf3"; g.beginPath(); g.moveTo(7.9 * s, 11.2 * s); g.lineTo(7.9 * s, 10.3 * s); g.lineTo(8.8 * s, 11.2 * s); g.closePath(); g.fill();
    g.fillStyle = "#d8dee4";
    ["A1", "A2", "B1", "B2"].forEach((n, i) => { g.save(); g.translate((17.5 + i * 0.9) * s + 6, 1.7 * s); g.rotate(-Math.PI / 2); g.font = `bold ${0.32 * s}px Consolas`; g.textAlign = "left"; g.fillText("DIMM_" + n, 0, 0); g.restore(); });
    g.font = `${0.3 * s}px Consolas`;
    [["PLED+", 17.3, 27.85], ["PLED−", 18.5, 27.85], ["PWR", 20, 27.85], ["HDD+", 17.3, 30.25], ["HDD−", 18.5, 30.25], ["RST", 20, 30.25]].forEach(([t, u, v]) => L(t, u, v, "center"));
    g.font = `${0.36 * s}px Consolas`; g.fillStyle = "#8b949e"; L("BENCH X670-ATX", 21, 23, "center");
  });
}

function target(id, label, obj) {
  targets[id] = { id, label, obj };
  obj.traverse(o => { if (o.isMesh) { o.userData.tg = id; o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); } });
  return obj;
}
function itemObj(id, obj) {
  matObj[id] = obj;
  obj.traverse(o => { if (o.isMesh) { o.userData.it = id; o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); } });
  return obj;
}
function header(id, label, u, v, w, h, col = "#e8e8e8", d = 0.9) { return target(id, label, box(w, h, d, col, B(u, v, d / 2), MB)); }

/* ================= scéna ================= */
function build() {
  scene = new THREE.Scene(); scene.background = new THREE.Color("#0d1117");
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 1.7); dl.position.set(20, 50, 60); scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0x9fb4ff, 0.6); dl2.position.set(-40, 10, 30); scene.add(dl2);

  // stôl a podložka
  const wood = tex(256, 256, (g, w, h) => { g.fillStyle = "#3b3028"; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${20 + i % 3 * 10},${15 + i % 4 * 6},10,.35)`; g.beginPath(); g.moveTo(0, i * 4.3); g.bezierCurveTo(w / 3, i * 4.3 + 3, w * 2 / 3, i * 4.3 - 3, w, i * 4.3 + 1); g.stroke(); } }, [3, 1]);
  box(140, 3, 66, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.8 }), V(-22, DESK - 1.5, 18));
  const matT = tex(128, 128, (g, w, h) => { g.fillStyle = "#2c4560"; g.fillRect(0, 0, w, h); g.strokeStyle = "#35526f"; g.lineWidth = 1; for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [6, 5]);
  box(64, 0.3, 54, new THREE.MeshStandardMaterial({ map: matT, roughness: 0.9 }), V(-51, MATY - 0.15, 19));
  box(1.4, 0.5, 1.4, mat("#9aa3ad", 0.8, 0.3), V(-21, MATY + 0.1, -6));

  // skrinka
  const steel = mat("#3a414a", 0.55, 0.5), dark = mat("#262b31", 0.5, 0.55), CASE = new THREE.Group(); scene.add(CASE);
  const Z0 = -4.3, Z1 = 21, ZC = (Z0 + Z1) / 2, DZ = Z1 - Z0;
  box(43.1, 0.6, DZ, [steel, steel, new THREE.MeshStandardMaterial({ map: meshTex([22, 12]), metalness: 0.4, roughness: 0.6 }), steel, steel, steel], V(7.75, 18.2, ZC), CASE);
  box(43.1, 0.6, DZ, steel, V(7.75, -28.2, ZC), CASE);
  box(0.6, 47, DZ, steel, V(-13.8, -5, ZC), CASE);
  box(0.6, 47, DZ, dark, V(29.3, -5, ZC), CASE);
  box(43.1, 47, 0.6, steel, V(7.75, -5, Z0), CASE);
  box(42, 46, 0.4, dark, V(7.75, -5, -1.3), CASE);
  box(43.1, 0.9, 0.6, steel, V(7.75, 17.6, Z1), CASE); box(43.1, 0.9, 0.6, steel, V(7.75, -27.6, Z1), CASE);
  box(0.9, 47, 0.6, steel, V(-13.2, -5, Z1), CASE); box(0.9, 47, 0.6, steel, V(28.7, -5, Z1), CASE);
  const fs = mat("#1c2026", 0.3, 0.6);
  box(1.6, 47.4, DZ + 0.6, [new THREE.MeshStandardMaterial({ map: meshTex([12, 22]), metalness: 0.3, roughness: 0.6 }), fs, fs, fs, fs, fs], V(30.4, -5, ZC), CASE);
  box(0.4, 47.4, 0.8, mat("#ff7a2f", 0.2, 0.5), V(31.25, -5, Z1 - 0.3), CASE);
  [[-11, -2], [-11, 18], [27, -2], [27, 18]].forEach(([x, z]) => box(3, 0.9, 2.5, "#111", V(x, -28.95, z), CASE));
  for (let i = 0; i < 7; i++) box(0.3, 1.3, 2.2, mat("#aeb6bf", 0.8, 0.3), V(-13.4, -4.25 - i * 2.03, 2), CASE);
  const gr = mat("#0b0d10", 0.1, 0.9);
  [[14.4, 6.6, 1.6, 5], [14.4, -1, 1.6, 4], [14.4, -19.3, 1.6, 3], [-8, 16.9, 4, 1.2], [-8, -17.3, 4, 1.2], [8, -17.3, 4, 1.2]].forEach(([x, y, w, h]) => box(w, h, 0.1, gr, V(x, y, -1.05), CASE));
  target("CASE", "Kovová skrinka", CASE);
  // tlačidlá a porty hore
  const btn = cyl(1.0, 0.5, mat("#444c56", 0.7, 0.35), V(25.5, 18.7, 15)); target("BTN", "Tlačidlo zapnutia", btn);
  ledMat = new THREE.MeshStandardMaterial({ color: "#30363d", emissive: "#000" });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 8, 32), ledMat); ring.rotation.x = Math.PI / 2; ring.position.set(25.5, 18.55, 15); scene.add(ring);
  cyl(0.45, 0.3, mat("#444c56", 0.7, 0.35), V(25.5, 18.6, 11.8));
  [8.5, 6].forEach(z => box(1.4, 0.2, 0.6, "#1f6feb", V(25.5, 18.55, z)));
  box(0.9, 0.2, 0.35, "#111", V(25.5, 18.55, 3.8));
  [2, 0.6].forEach(z => cyl(0.3, 0.2, "#111", V(25.5, 18.55, z), scene, 16));
  // ventilátory skrinky
  [5, -8.5].forEach(y => { const f = fan(12); f.rotation.y = -Math.PI / 2; f.position.set(27.6, y, 9); scene.add(f); });
  const rf = fan(12); rf.rotation.y = Math.PI / 2; rf.position.set(-12.2, 10, 9); scene.add(rf);
  // stĺpiky a miesto pre dosku
  [[0.6, 0.6], [12, 0.6], [23.8, 0.6], [0.6, 15], [12, 15], [23.8, 15], [0.6, 29.9], [12, 29.9], [23.8, 29.9]].forEach(([u, v]) => { const s = cyl(0.3, 0.9, mat("#d4a72c", 0.9, 0.3), B(u, v, -0.6), scene, 6); s.rotation.x = Math.PI / 2; });
  const mbc = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 30.5), new THREE.MeshStandardMaterial({ color: "#58a6ff", transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
  mbc.position.set(0, 0, -0.5); scene.add(mbc); target("MB_CASE", "Miesto pre základnú dosku (distančné stĺpiky)", mbc);
  const bay = new THREE.Mesh(new THREE.BoxGeometry(15, 8.6, 14), new THREE.MeshStandardMaterial({ color: "#58a6ff", transparent: true, opacity: 0.07, depthWrite: false }));
  bay.position.set(-5.5, -23.4, 8); scene.add(bay); target("PSU", "Miesto pre zdroj", bay);

  // ===== základná doska =====
  MB = new THREE.Group(); scene.add(MB);
  const side = mat("#15191d");
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(24.4, 30.5, 0.16), [side, side, side, side, new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.8, metalness: 0.1 }), side]);
  pcb.position.z = -0.08; MB.add(pcb);
  box(3, 15, 2.4, mat("#3d444d", 0.6, 0.4), B(1.3, 7.5, 1.2), MB);
  box(4.5, 3.5, 1.4, mat("#30363d", 0.7, 0.4), B(7, 3.2, 0.7), MB);
  box(6, 4.5, 1.2, mat("#30363d", 0.7, 0.4), B(17.5, 23, 0.6), MB);
  const sock = new THREE.Group(); sock.position.copy(B(11, 8, 0)); MB.add(sock);
  box(5.4, 5.4, 0.4, mat("#9aa3ad", 0.8, 0.35), V(0, 0, 0.2), sock);
  box(4.2, 4.2, 0.42, mat("#3a3226", 0.3, 0.7), V(0, 0, 0.22), sock);
  tri(sock, -2.6, -2.6, 0.42, 0.9);
  target("SOCKET", "Pätica procesora AM5", sock);
  const lev = new THREE.Group(); lev.position.copy(B(13.95, 10.6, 0.3)); MB.add(lev);
  box(0.25, 5.4, 0.25, mat("#c9d1d9", 0.8, 0.3), V(0, 2.7, 0), lev);
  box(0.25, 0.25, 1.2, mat("#c9d1d9", 0.8, 0.3), V(0, 5.4, 0.6), lev);
  lev.rotation.x = 1.1; mounted.lever = lev; target("LEVER", "Páčka pätice", lev);
  ["A1", "A2", "B1", "B2"].forEach((n, i) => {
    const g = new THREE.Group(); g.position.copy(B(17.5 + i * 0.9, 8.65, 0)); MB.add(g);
    box(0.6, 13.3, 0.7, i % 2 ? "#1c1c1c" : "#3a3a3a", V(0, 0, 0.35), g);
    box(0.7, 0.5, 1.0, "#cfd6dd", V(0, 6.9, 0.5), g); box(0.7, 0.5, 1.0, "#cfd6dd", V(0, -6.9, 0.5), g);
    target("DIMM_" + n, "DIMM_" + n, g);
  });
  header("ATX_PWR", "ATX_PWR", 22.9, 8.6, 1.0, 5.2, "#eaeaea", 1.2);
  header("CPU_PWR1", "CPU_PWR1", 4.2, 1.3, 2.4, 1.0);
  header("CPU_FAN", "CPU_FAN", 13.2, 1.2, 1.1, 0.5, "#eaeaea", 0.6);
  header("USB3_1", "USB3_1", 22.9, 16, 0.9, 2.2, "#1f6feb", 0.9);
  header("M2", "M.2_1", 13, 16.6, 8.2, 0.6, "#2d333b", 0.3);
  header("SYS_FAN1", "SYS_FAN1", 12.2, 29.4, 1.0, 0.5, "#eaeaea", 0.6);
  header("HD_AUDIO", "HD_AUDIO", 2.6, 29.4, 2.0, 0.9, "#eaeaea", 0.6);
  [["F_PL+", "PLED+", 17.3, 28.4], ["F_PL-", "PLED−", 18.5, 28.4], ["F_PWR", "PWR", 20, 28.4],
   ["F_HD+", "HDD+", 17.3, 29.35], ["F_HD-", "HDD−", 18.5, 29.35], ["F_RST", "RST", 20, 29.35]].forEach(([id, l, u, v]) =>
    header(id, l, u, v, id === "F_PWR" || id === "F_RST" ? 1.3 : 0.6, 0.5, "#d4a72c", 0.5));
  const s1 = new THREE.Group(); s1.position.copy(B(8.5, 19.5)); MB.add(s1); box(8.9, 0.7, 0.9, "#cfd6dd", V(0, 0, 0.45), s1); target("PCIE1", "PCIEX16_1", s1);
  const s2 = new THREE.Group(); s2.position.copy(B(8.5, 26)); MB.add(s2); box(8.9, 0.7, 0.9, "#4b535c", V(0, 0, 0.45), s2); target("PCIE2", "PCIEX16_2", s2);

  // ===== diely na stole =====
  const c = new THREE.Group(); c.position.set(-72, MATY, 3); c.rotation.x = -Math.PI / 2; scene.add(c);
  box(6.5, 6.5, 0.3, mat("#e6edf3", 0.1, 0.4), V(0, 0, 0.15), c);
  const cpu = mkCPU(); cpu.position.z = 0.3; c.add(cpu); c.userData.cpu = cpu; itemObj("cpu", c);
  const r1 = new THREE.Group(); r1.position.set(-72, MATY, 12); scene.add(r1);
  [0, 4.6].forEach(dz => { const r = mkRAM(); r.rotation.z = Math.PI / 2; r.position.set(0, 0.25, dz); r1.add(r); });
  itemObj("ram", r1);
  const m2 = mkM2(); m2.rotation.x = -Math.PI / 2; m2.position.set(-72, MATY + 0.05, 26); scene.add(m2); itemObj("m2", m2);
  const co = mkCooler(); co.rotation.x = -Math.PI / 2; co.position.set(-28, MATY, -1); scene.add(co); itemObj("cool", co);
  const gp = mkGPU(); gp.rotation.x = Math.PI; gp.position.set(-50, MATY + 2.8, 38); scene.add(gp); itemObj("gpu", gp);
  const ps = mkPSU(); ps.position.set(-27, MATY + 4.3, 21); ps.rotation.y = -Math.PI / 2; scene.add(ps); itemObj("psu", ps);

  setMB(!!W().done.mb);
  Object.keys(W().done).forEach(k => place(k));
  cpuRot();
}
function setMB(inCase) {
  if (inCase) { MB.position.set(0, 0, 0); MB.rotation.set(0, 0, 0); targets.MB_CASE.obj.visible = false; }
  else { MB.position.copy(MB_MAT.p); MB.rotation.copy(MB_MAT.r); }
  MB.updateMatrixWorld(true);
}
function cpuRot() { const c = matObj.cpu; if (c) c.userData.cpu.rotation.z = -W().rot * Math.PI / 2; dirty = true; }

function tube(pts, r, col, parent = scene) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, "centripetal");
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, 100, r, 8), mat(col, 0.1, 0.7)); m.userData.nopick = 1; parent.add(m); return m;
}
function sleeved(pts, n, col) { for (let i = 0; i < n; i++) tube(pts.map(p => p.clone().add(V(0, 0, (i - (n - 1) / 2) * 0.3))), 0.15, col); }
const tpos = id => { const v = new THREE.Vector3(); targets[id].obj.getWorldPosition(v); return v; };
const thru = (x, y) => [V(x, y, -2.9), V(x, y, 0.9)];

function place(k) {
  const P = V(2.3, -22, 9), PB = [P, V(7, -22, 7), V(13.5, -20.5, 2.5), ...thru(14.4, -19.3).reverse()];
  const end = (id, dx = 0, dy = 0, dz = 0.8) => tpos(id).add(V(dx, dy, dz));
  if (k === "esd" && false) { tube([V(-21, MATY + 0.4, -6), V(-19, MATY + 2, 2), V(-16, -24, 14), V(-14.4, -25.5, 19)], 0.15, "#3fb950"); box(0.6, 1.2, 1.6, mat("#9aa3ad", 0.8, 0.3), V(-14.3, -25.5, 19.6)); }
  if (k === "cpu") { const g = mkCPU(); g.position.copy(B(11, 8, 0.45)); MB.add(g); }
  if (k === "lever") mounted.lever.rotation.x = 0;
  if (k === "cool") { const g = mkCooler(); g.position.copy(B(11, 8, 0.9)); MB.add(g); }
  if (k.startsWith("ram_")) { const i = ["A1", "A2", "B1", "B2"].indexOf(k.slice(9)); const r = mkRAM(); r.position.copy(B(17.5 + i * 0.9, 8.65, 0.55)); MB.add(r); }
  if (k === "m2") { const g = mkM2(); g.position.copy(B(12.8, 17.7, 0.45)); MB.add(g); }
  if (k === "mb") setMB(true);
  if (k === "gpu") { const g = mkGPU(); g.position.set(2.2, -6.5, 6.6); scene.add(g); target("GPU_PWR", "8-pin napájanie na grafickej karte", g.userData.pw); }
  if (k === "psu") { const g = mkPSU(); g.position.set(-5.5, -23.4, 8); scene.add(g); targets.PSU.obj.visible = false; }
  const tc = [V(28, 17.4, -2.9), V(22, 10, -2.9)];
  if (k === "atx") sleeved([...PB, V(14.4, -6, -2.9), ...thru(14.4, 6.6), V(13.2, 6.6, 0.9), end("ATX_PWR", 0.7, 0, -0.1)], 4, "#15171a");
  if (k === "eps") sleeved([...PB, V(10, 16.9, -2.9), ...thru(-8, 16.9), V(-8, 15.6, 1.2), end("CPU_PWR1", 0, 0.5, 0.2)], 2, "#15171a");
  if (k === "pcie") sleeved([P, V(8, -21, 10), V(13, -12, 12), V(12.5, -3, 11.6), end("GPU_PWR", 0, 0.5, 0)], 2, "#15171a");
  if (k === "cfan") { const a = targets.CPU_FAN.obj.position.clone(), o = B(11, 8, 0); tube([o.clone().add(V(-3.7, 5.5, 8)), o.clone().add(V(-2, 7.2, 2)), a.add(V(0, 0, 0.5))], 0.12, "#15171a", MB); }
  if (k === "sfan") tube([V(26.2, -12, 6), V(20, -16.6, 3), V(8, -16.4, 1), end("SYS_FAN1", 0, -0.2, 0.3)], 0.12, "#15171a");
  if (k === "usb") tube([...tc, ...thru(14.4, -1), V(12.2, -0.75, 1), end("USB3_1", 0.3, 0, 0.3)], 0.3, "#1f6feb");
  if (k === "hda") tube([...tc, V(-2, -17.3, -2.9), ...thru(-8, -17.3), end("HD_AUDIO", 0, -0.3, 0.3)], 0.2, "#15171a");
  const fp = { pwr: "#3fb950", rst: "#58a6ff", "pl+": "#f85149", "pl-": "#e6edf3", "hd+": "#d29922", "hd-": "#e6edf3" };
  if (fp[k]) { const tg = IT.find(i => i.id === k).t[0]; tube([...tc, V(10, -17.3, -2.9), ...thru(8, -17.3), end(tg, 0, -0.25, 0.25)], 0.07, fp[k]); }
  if (k === "on") powerOn();
  const it = IT.find(i => k === i.id || k.startsWith(i.id + "_"));
  if (it && matObj[it.id] && itDone(it)) matObj[it.id].visible = false;
  dirty = true;
}
function powerOn() { ledMat.color.set("#58a6ff"); ledMat.emissive.set("#58a6ff"); rings.forEach(r => { r.material.emissive.set("#2f6fd0"); r.material.color.set("#58a6ff"); }); dirty = true; }

/* ================= UI ================= */
const fb = (cls, t) => { const e = $("#b3Fb"); e.className = "fb " + cls; e.textContent = t; };
function svgCPU(r, label) {
  const c = [[8, 52], [8, 8], [52, 8], [52, 52]][r], dx = c[0] < 30 ? 13 : -13, dy = c[1] < 30 ? 13 : -13, so = label === "Pätica";
  return `<div style="text-align:center"><svg width="70" height="70" viewBox="0 0 60 60"><rect x="2" y="2" width="56" height="56" rx="3" fill="${so ? "#9aa3ad" : "#c9d0d8"}"/>${so ? '<rect x="10" y="10" width="40" height="40" fill="#3a3226"/>' : ""}<polygon points="${c[0]},${c[1]} ${c[0] + dx},${c[1]} ${c[0]},${c[1] + dy}" fill="#e3b341"/></svg><div class="hint" style="margin:0">${label}</div></div>`;
}
function preview() {
  const it = IT.find(i => i.id === sel), e = $("#b3Sel");
  if (!it) { e.innerHTML = `<p class="hint" style="margin:0">Vyber diel alebo kábel v zozname alebo kliknutím na diel na stole. Potom klikni na miesto, kam patrí.</p>`; return; }
  let h = `<b>${it.n}</b><p class="hint" style="margin:6px 0 0">${it.d}</p>`;
  if (it.rot && !itDone(it)) h += `<p class="hint" style="margin:10px 0 4px">Pohľad zhora, horný okraj dosky (CPU_PWR1) je hore:</p><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">${svgCPU(W().rot, "Procesor")}${svgCPU(0, "Pätica")}<button class="btn" id="b3Rot">Otočiť o 90°</button></div>`;
  e.innerHTML = h;
  const rb = $("#b3Rot"); if (rb) rb.onclick = otoc;
}
function otoc() { if (A.locked()) return; W().rot = (W().rot + 1) % 4; A.save(); cpuRot(); preview(); }
function glowItem(id, c) { const o = matObj[id]; if (o) o.traverse(m => { if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.emissive && x.emissive.setHex(c)); }); dirty = true; }
function vyber(id) {
  if (A.locked()) return;
  if (sel) glowItem(sel, 0);
  sel = sel === id ? null : id;
  if (sel) glowItem(sel, 0x5a2a08);
  const it = IT.find(i => i.id === sel);
  if (it && ["cpu", "cool", "ram", "m2"].includes(it.id) && !W().done.mb && !itDone(it) && !mbTween) {
    const a = new THREE.Vector3(); matObj[it.id].getWorldPosition(a); const b = tpos(it.t[0]), m = a.clone().add(b).multiplyScalar(0.5), d = Math.max(22, a.distanceTo(b) * 1.3);
    go([m.x, m.y + d * 0.8, m.z + d * 0.6], [m.x, m.y, m.z]);
  }
  ui();
}

export function ui() {
  const w = W(), n = Object.keys(w.done).filter(k => k !== "esd").length;
  $("#b3n").textContent = n; $("#b3all").textContent = KROKY; $("#b3e").textContent = w.err; $("#b3h").textContent = w.hint;
  if (A.learn) w.ord = IT.map(i => i.id);
  else if (!w.ord || w.ord.length !== IT.length || !IT.every(i => w.ord.includes(i.id))) {
    const o = IT.map(i => i.id); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    w.ord = o; A.save();
  }
  $("#b3Items").innerHTML = w.ord.map(id => IT.find(i => i.id === id)).map(it => {
    const d = itDone(it), c = it.cnt ? it.t.filter(tg => w.done[key(it, tg)]).length : 0;
    return `<button data-i="${it.id}" class="${d ? "done" : sel === it.id ? "on" : ""}"${d ? " disabled" : ""}>${it.n}${it.cnt && !d ? ` <span>(${c}/${it.cnt})</span>` : ""}</button>`;
  }).join("");
  $("#b3Items").querySelectorAll("button").forEach(b => b.onclick = () => vyber(b.dataset.i));
  $("#b3Faz").innerHTML = FAZY.map((f, i) => { const its = IT.filter(x => x.f === i), ok = i === 4 ? !!w.done.on : its.every(itDone) && (i !== 0 || w.done.lever); return `<span class="${ok ? "ok" : ""}">${i + 1}. ${f}</span>`; }).join("");
  preview(); A.upd();
}

function chyba(t, detail) { W().err++; A.log("chyba", detail, false); fb("bad", t); A.save(); ui(); }
function hotovo(k, t, detail) {
  W().done[k] = 1; A.log("hotové", detail, true);
  if (k === "mb") animMB(); else place(k);
  fb("ok", t); A.save(); ui();
}
function animMB() {
  targets.MB_CASE.obj.visible = false; matObj.mb = null;
  mbTween = { t0: performance.now(), p0: MB.position.clone(), q0: MB.quaternion.clone(), q1: new THREE.Quaternion() };
  go(...VIEWS.skrinka);
}

const DVOJ = "Pri dvoch pamätiach patria do slotov A2 a B2, len tak bežia v dvojkanáli. Je to v manuáli dosky.";
const LED = "Plus a mínus sú prehodené. LED je dióda, naopak svietiť nebude.";
const ZLE = {
  "ram:DIMM_A1": DVOJ, "ram:DIMM_B1": DVOJ,
  "gpu:PCIE2": "Spodný slot má zapojené iba 4 linky (x4). Grafika patrí do horného PCIEX16_1, ktorý má všetkých 16.",
  "eps:GPU_PWR": "Toto je EPS kábel pre procesor. Grafika potrebuje PCIe 6+2. Majú 8 pinov, ale iné zapojenie, nasilu zasunutý vie zničiť diel.",
  "pcie:CPU_PWR1": "Toto je PCIe kábel pre grafiku. Procesor potrebuje EPS. Majú 8 pinov, ale iné zapojenie, nasilu zasunutý vie zničiť diel.",
  "cfan:SYS_FAN1": "Ventilátor chladiča patrí do CPU_FAN. Doska ho sleduje a bez neho ohlási chybu alebo vypne počítač.",
  "sfan:CPU_FAN": "CPU_FAN je určený pre chladič procesora. Ventilátor skrinky patrí do SYS_FAN.",
  "pl+:F_PL-": LED, "pl-:F_PL+": LED, "hd+:F_HD-": LED, "hd-:F_HD+": LED,
  "pwr:F_RST": "Toto je tlačidlo zapnutia, patrí na PWR.", "rst:F_PWR": "Toto je reset, patrí na RST."
};
const PRE = {
  cpu: "Najprv vlož procesor.", lever: "Najprv zavri páčku pätice.", psu: "Najprv namontuj zdroj, káble idú z neho.", gpu: "Najprv namontuj grafickú kartu.",
  cool: "Ventilátor je súčasť chladiča, najprv namontuj chladič.", ram: "Najprv osaď pamäte.", m2: "Najprv osaď M.2 disk.",
  mb: "Najprv vlož základnú dosku do skrinky."
};

function klik(tg) {
  if (A.locked() || mbTween) return;
  const w = W();
  if (tg === "LEVER" && sel && IT.find(i => i.id === sel).t.includes("SOCKET")) tg = "SOCKET";
  else if ((tg === "LEVER" || tg === "BTN") && sel) { glowItem(sel, 0); sel = null; ui(); }
  if (tg === "LEVER" && !sel) {
    if (w.done.lever) return fb("", "Páčka je už zavretá.");
    if (!w.done.cpu) return chyba("Páčku zatvor až vtedy, keď je procesor v pätici.", "páčka bez procesora");
    return hotovo("lever", "Páčka je zavretá, procesor drží.", "zavrel páčku pätice");
  }
  if (tg === "BTN" && !sel) {
    if (w.done.on) return fb("ok", "Počítač je zapnutý.");
    if (!allParts()) return chyba("Ešte nie je všetko namontované a zapojené. Zapínať sa to nemá.", "zapol nehotový počítač");
    return hotovo("on", "Počítač sa zapol, ventilátory sa točia a svieti kontrolka. Stavba je hotová.", "zapol počítač");
  }
  const T = targets[tg];
  if (!sel) return fb("", T.label + ". Najprv vyber diel alebo kábel.");
  const it = IT.find(i => i.id === sel);
  if (["CASE", "MB_CASE", "PSU"].includes(tg) && !it.t.includes(tg)) return fb("", `${it.n}: tu nič nemontuješ. Klikni na konkrétny konektor, slot alebo miesto.`);
  if (!it.t.includes(tg)) return chyba(ZLE[it.id + ":" + tg] || `${it.n} sem (${T.label}) nepatrí.`, `${it.n} → ${T.label}`);
  if (it.id === "mb") { const ch = it.pre.filter(p => !isDone(p)); if (ch.length) return chyba("Procesor, chladič, pamäte a M.2 disk sa montujú na dosku ešte na stole, v skrinke by sa to robilo ťažko. " + PRE[ch[0]], "doska do skrinky pred dokončením"); }
  for (const p of it.pre || []) if (!isDone(p)) return chyba(PRE[p], `${it.n} pred krokom ${p}`);
  const k = key(it, tg);
  if (w.done[k]) return fb("", "Tu už je zapojené.");
  if (it.id === "cpu" && w.rot !== 0) return chyba("Procesor je otočený zle. Zlatý trojuholník na procesore musí byť pri trojuholníku na pätici. Nasilu by sa ohli piny.", "procesor otočený zle");
  hotovo(k, `${it.n}: hotové.`, `${it.n} → ${T.label}`);
  if (itDone(it)) { glowItem(it.id, 0); sel = null; }
  ui();
}

function napoveda() {
  if (A.locked() || mbTween) return;
  const w = W();
  let it = IT.find(i => i.id === sel && !itDone(i));
  if (!it && A.learn) {
    const ok = i => !itDone(i) && (i.pre || []).every(isDone);
    if (w.done.cpu && !w.done.lever) { blink = performance.now() + 3000; blinkT = "LEVER"; focusOn(tpos("LEVER")); return fb("", "Ďalší krok: zavri páčku pätice (bliká), aby procesor držal."); }
    if (allParts() && !w.done.on) { blink = performance.now() + 3000; blinkT = "BTN"; focusOn(tpos("BTN")); return fb("", "Všetko je zapojené. Zapni počítač tlačidlom hore na skrinke (bliká)."); }
    it = IT.find(ok);
    if (it) vyber(it.id);
  }
  if (!it) return fb("", "Najprv vyber diel alebo kábel, s ktorým potrebuješ pomôcť. Nápoveda ti ukáže, kam patrí.");
  const tg = it.t.find(t => !w.done[key(it, t)]);
  if (!tg || !targets[tg]) return fb("", it.n + " sa montuje na grafickú kartu. Najprv musí byť grafická karta v skrinke.");
  w.hint++; A.log("nápoveda", it.n + " → " + targets[tg].label, ""); A.save();
  blink = performance.now() + 3000; blinkT = tg;
  let t = `${it.n} patrí sem: ${targets[tg].label} (bliká).`;
  if (it.rot && w.rot !== 0) t += " Pozor, procesor ešte nie je správne otočený.";
  fb("", t); focusOn(tpos(tg)); ui();
}

/* ================= kamera ================= */
const VIEWS = {
  stol: [[-50, 30, 56], [-50, -29, 13]], skrinka: [[30, 4, 84], [8, -6, 6]],
  celok: [[-26, 34, 128], [-26, -14, 12]], spodok: [[6, -10, 48], [-2, -20, 6]]
};
const view = v => {
  if (v === "doska") return W().done.mb || mbTween ? [[4, 2, 46], [1, 1, 0]] : [[-50, 12, 34], [-50, -29, 11]];
  if (v === "panel") return W().done.mb ? [[7.5, -10.5, 15], [6.8, -14.2, 0]] : [[-43, -15, 34], [-43, -29, 25]];
  return VIEWS[v];
};
function go(p, t) { tween = { t0: performance.now(), p0: cam.position.clone(), q0: ctl.target.clone(), p1: V(...p), q1: V(...t) }; }
function focusOn(v) { if (v.y < -24) go([v.x, v.y + 20, v.z + 22], [v.x, v.y, v.z]); else go([v.x + 6, v.y + 4, v.z + 28], [v.x, v.y, v.z]); }

function pick(e) {
  const r = R.domElement.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(mouse, cam);
  const all = []; scene.traverse(o => { if (o.isMesh && !o.userData.nopick) { let v = true, p = o; while (p) { if (!p.visible) { v = false; break; } p = p.parent; } if (v) all.push(o); } });
  const h = ray.intersectObjects(all, false).find(x => x.object.userData.tg || x.object.userData.it || !(x.object.material.transparent));
  if (!h) return null;
  return h.object.userData.tg ? { tg: h.object.userData.tg } : h.object.userData.it ? { it: h.object.userData.it } : null;
}
function glow(id, c) { const t = targets[id]; if (!t) return; t.obj.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.emissive && m.emissive.setHex(c || 0)); }); }
const NAZ = id => IT.find(i => i.id === id).n;

export function start() {
  if (R) { resize(); return; }
  const wrap = $("#b3Wrap");
  R = new THREE.WebGLRenderer({ antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio));
  wrap.prepend(R.domElement);
  cam = new THREE.PerspectiveCamera(38, 1, 0.5, 500);
  ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.minDistance = 6; ctl.maxDistance = 180;
  ctl.addEventListener("change", () => dirty = true);
  build();
  const v0 = W().done.mb ? VIEWS.skrinka : VIEWS.stol; cam.position.set(...v0[0]); ctl.target.set(...v0[1]);
  resize(); new ResizeObserver(resize).observe(wrap);
  let down = null;
  const el = R.domElement;
  el.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  el.addEventListener("pointerup", e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
      const p = pick(e);
      if (p && p.tg) klik(p.tg);
      else if (p && p.it) { if (p.it === "cpu" && sel === "cpu") otoc(); else vyber(p.it); }
    }
    down = null;
  });
  el.addEventListener("pointermove", e => {
    if (e.buttons) return; const p = pick(e), tip = $("#b3Tip"), t = p && p.tg;
    if (t !== hover) { if (hover && hover !== blinkT) glow(hover); hover = t; if (t) glow(t, 0x7a3a10); dirty = true; }
    if (p) { const r = el.getBoundingClientRect(); tip.hidden = false; tip.textContent = p.tg ? targets[p.tg].label : NAZ(p.it) + (p.it === "cpu" && sel === "cpu" ? " (kliknutím otočíš)" : ""); tip.style.left = (e.clientX - r.left + 14) + "px"; tip.style.top = (e.clientY - r.top + 10) + "px"; el.style.cursor = "pointer"; }
    else { tip.hidden = true; el.style.cursor = ""; }
  });
  el.addEventListener("pointerleave", () => { $("#b3Tip").hidden = true; });
  document.querySelectorAll("#b3Cam button[data-v]").forEach(b => b.onclick = () => go(...view(b.dataset.v)));
  $("#b3Hint").onclick = napoveda;
  addEventListener("keydown", e => {
    if (!(A.active ? A.active() : $("#t6").classList.contains("on")) || e.target.tagName === "INPUT") return;
    if (e.key === "v" || e.key === "V") go(...view(W().done.mb ? "skrinka" : "stol"));
    if ((e.key === "r" || e.key === "R") && sel === "cpu") otoc();
    if (e.key === "Escape" && sel) vyber(sel);
  });
  ui();
  const loop = now => {
    requestAnimationFrame(loop);
    if (!el.offsetParent) return;
    if (tween) { const k = Math.min(1, (now - tween.t0) / 800), s = k * k * (3 - 2 * k); cam.position.lerpVectors(tween.p0, tween.p1, s); ctl.target.lerpVectors(tween.q0, tween.q1, s); if (k >= 1) tween = null; dirty = true; }
    if (mbTween) {
      const k = Math.min(1, (now - mbTween.t0) / 1400), s = k * k * (3 - 2 * k);
      MB.position.lerpVectors(mbTween.p0, V(0, 0, 0), s); MB.position.y += Math.sin(s * Math.PI) * 14; MB.position.z += Math.sin(s * Math.PI) * 16;
      MB.quaternion.slerpQuaternions(mbTween.q0, mbTween.q1, s); dirty = true;
      if (k >= 1) { mbTween = null; setMB(true); }
    }
    if (blinkT) { if (now < blink) { glow(blinkT, Math.floor(now / 250) % 2 ? 0xff7a2f : 0); dirty = true; } else { glow(blinkT); blinkT = null; dirty = true; } }
    if (W().done.on) { spin.forEach(s => s.rotation.z += 0.3); dirty = true; }
    ctl.update();
    if (dirty) { R.render(scene, cam); dirty = false; }
  };
  requestAnimationFrame(loop);
}
function resize() { const w = $("#b3Wrap"), W2 = w.clientWidth, H = w.clientHeight; if (!W2) return; R.setSize(W2, H); cam.aspect = W2 / H; cam.updateProjectionMatrix(); dirty = true; }

export function _test(id, tg) { sel = id; klik(tg); }
export function _wait() { return !mbTween; }
export function _proj(id) { const v = tpos(id).project(cam), r = R.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }
