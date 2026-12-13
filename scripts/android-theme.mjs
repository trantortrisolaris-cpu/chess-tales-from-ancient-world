// Keeps the game looking the same whether the phone is in light or dark mode.
//
// Capacitor generates the Android app with a "DayNight" theme. When the phone is in dark mode
// that theme becomes dark, and Android's WebView then applies *algorithmic darkening* to the
// page: it recolours backgrounds, SVG art and text on its own, so the board, the pieces and
// the portraits look different. The game already has its own dark palette, so we pin the app
// to a light (non-DayNight) theme and forbid forced darkening.
//
// Run after `npx cap add android` / `npx cap sync android` (the android/ folder is generated).
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const res = "android/app/src/main/res";
if (!existsSync(res)) {
  console.error("android-theme: " + res + " not found — run `npx cap add android` first.");
  process.exit(1);
}

const NO_DARK = '<item name="android:forceDarkAllowed">false</item>';
let touched = 0;

for (const dir of readdirSync(res).filter((d) => d.startsWith("values"))) {
  const file = join(res, dir, "styles.xml");
  if (!existsSync(file)) continue;
  const before = readFileSync(file, "utf8");
  let xml = before
    // DayNight follows the system dark mode: use the light variants instead.
    .replace(/Theme\.AppCompat\.DayNight\.NoActionBar/g, "Theme.AppCompat.Light.NoActionBar")
    .replace(/Theme\.AppCompat\.DayNight\.DarkActionBar/g, "Theme.AppCompat.Light.DarkActionBar")
    .replace(/Theme\.AppCompat\.DayNight/g, "Theme.AppCompat.Light")
    .replace(/Theme\.MaterialComponents\.DayNight/g, "Theme.MaterialComponents.Light")
    .replace(/Theme\.Material3\.DayNight/g, "Theme.Material3.Light");
  // Every app style (the splash screen included) refuses forced darkening.
  xml = xml.replace(/(<style\s+name="AppTheme[^"]*"[^>]*>)([\s\S]*?)(<\/style>)/g, (m, open, body, close) =>
    body.includes("forceDarkAllowed") ? m : open + body.replace(/\s*$/, "") + "\n        " + NO_DARK + "\n    " + close);
  if (xml !== before) {
    writeFileSync(file, xml);
    touched++;
    console.log("android-theme: patched " + file);
  }
}
console.log(touched ? "android-theme: done" : "android-theme: nothing to change");
