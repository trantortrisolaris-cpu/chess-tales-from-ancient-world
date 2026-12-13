// Copies the game runtime files from web/ into www/ (what Capacitor packs into the app).
// Tests, Netlify config and the service worker are left out: the app bundles its own files.
import { cpSync, rmSync, mkdirSync } from "node:fs";

rmSync("www", { recursive: true, force: true });
mkdirSync("www", { recursive: true });
for (const f of ["index.html", "styles.css", "manifest.webmanifest"]) cpSync(`web/${f}`, `www/${f}`);
for (const d of ["icons", "src"]) cpSync(`web/${d}`, `www/${d}`, { recursive: true });
console.log("www/ ready");
