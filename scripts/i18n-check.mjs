// Lists every translatable string in the game and reports what each locale is missing.
//   node scripts/i18n-check.mjs          -> summary per language
//   node scripts/i18n-check.mjs keys     -> every UI key (JSON)
//   node scripts/i18n-check.mjs missing es -> the keys Spanish still lacks
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const SRC = "web/src";
const files = [];
for (const dir of ["", "data", "engine"]) {
  for (const f of readdirSync(`${SRC}/${dir}`)) if (f.endsWith(".js")) files.push(`${SRC}/${dir ? dir + "/" : ""}${f}`);
}

// Pull the string literals out of every T(...), TN(...), CAW.t(...), CAW.tn(...) and t(...) call.
const keys = new Set();
const NOT_TEXT = new Set(["player", "enemy", "battle", "checkmate", "strike"]);   // identifiers compared inside T(...)
const LIT = /'((?:[^'\\]|\\.)*)'/g;
for (const f of files) {
  const s = readFileSync(f, "utf8");
  const re = /(?:\bCAW\.tn?|\bTN|\bT|[^.\w]t)\(/g;
  let m;
  while ((m = re.exec(s))) {
    let i = m.index + m[0].length, depth = 1, brace = 0, start = i, q = null;
    for (; i < s.length && depth > 0; i++) {
      const c = s[i];
      if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
      if (c === "'" || c === '"') q = c;
      else if (c === "(") depth++;
      else if (c === ")") depth--;
    }
    const inner = s.slice(start, i - 1);
    // ignore literals inside the {vars} object
    const head = inner.replace(/\{[^{}]*:[^{}]*\}/g, "");
    for (const l of head.matchAll(LIT)) {
      const v = l[1].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
      if (/[A-Za-z]{2}/.test(v) && !NOT_TEXT.has(v)) keys.add(v);
    }
  }
}
// Strings passed through a variable.
["ATK", "DEF", "damage", "max HP", "MOV", "XP per victory", "only {who}",
 "Open plains", "Desert", "Forest", "Hills", "Plains"].forEach((k) => keys.add(k));

const all = [...keys].sort();
const ctx = { console };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(`${SRC}/i18n/i18n.js`, "utf8"), ctx);
const locales = readdirSync(`${SRC}/i18n`).filter((f) => /^[a-z]{2}\.js$/.test(f));
for (const f of locales) vm.runInContext(readFileSync(`${SRC}/i18n/${f}`, "utf8"), ctx);

const [cmd, arg] = process.argv.slice(2);
if (cmd === "keys") { console.log(JSON.stringify(all, null, 1)); process.exit(0); }
if (cmd === "missing") {
  const ui = (ctx.CAW.LOCALES[arg] || {}).ui || {};
  console.log(JSON.stringify(all.filter((k) => !(k in ui)), null, 1));
  process.exit(0);
}
let bad = 0;
console.log(all.length + " UI strings");
for (const l of ctx.CAW.LANGS) {
  if (l.id === "en") continue;
  const L = ctx.CAW.LOCALES[l.id];
  if (!L) { console.log(l.id + ": NO LOCALE FILE"); bad++; continue; }
  const missing = all.filter((k) => !(k in L.ui));
  const unused = Object.keys(L.ui).filter((k) => !keys.has(k));
  // placeholders must survive translation
  const broken = all.filter((k) => k in L.ui && [...k.matchAll(/\{(\w+)\}/g)].some((m) => !L.ui[k].includes(m[0])));
  console.log(`${l.id}: missing ${missing.length}, unused ${unused.length}, broken placeholders ${broken.length}`);
  if (missing.length || broken.length) bad++;
  if (process.argv.includes("-v")) { missing.forEach((k) => console.log("   - " + k)); unused.forEach((k) => console.log("   ? " + k)); broken.forEach((k) => console.log("   ! " + k)); }
}
process.exit(bad ? 1 : 0);
