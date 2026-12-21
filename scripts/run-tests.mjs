// Runs web/tests.html headless in Node: loads every <script src> into one VM context
// with a tiny DOM stub, then runs the inline test block. Usage: node scripts/run-tests.mjs [-v]
import fs from 'fs'; import vm from 'vm'; import path from 'path';
const dir = 'web', html = fs.readFileSync(path.join(dir, 'tests.html'), 'utf8');
const el = () => ({ appendChild() {}, style: {}, set textContent(v) {}, className: '' });
const store = {};
const ctx = { console, Math, Date, JSON, setTimeout, clearTimeout,
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  navigator: { language: 'en' }, document: { getElementById: el, createElement: el, title: '' } };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) vm.runInContext(fs.readFileSync(path.join(dir, m[1]), 'utf8'), ctx, { filename: m[1] });
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
inline.forEach(code => vm.runInContext(code, ctx, { filename: 'tests.html' }));
const r = ctx.__CAW_TESTS__;
r.results.filter(x => !x.ok || process.argv.includes('-v')).forEach(x => console.log((x.ok ? 'PASS ' : 'FAIL ') + x.name + (x.ok ? '' : ' -> ' + x.err)));
console.log(`passed ${r.passed} failed ${r.failed} total ${r.total}`);
process.exit(r.failed ? 1 : 0);
