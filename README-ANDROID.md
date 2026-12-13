# A Tale of the Ancient World — versión Android

El juego es 100 % web (HTML/JS/CSS), sin dependencias externas. Hay tres formas de convertirlo
en app de Android; de la más fácil a la más completa.

## Opción A — PWABuilder (sin instalar nada, ~5 minutos)
1. Sube `a-tale-of-the-ancient-world-NETLIFY.zip` a Netlify (arrastrar y soltar en app.netlify.com/drop).
2. Entra en https://www.pwabuilder.com, pega la URL de tu sitio y pulsa **Start**.
   (El juego ya incluye manifiesto, iconos y service worker.)
3. **Package for stores → Android** → descarga el paquete (APK para probar, AAB para Google Play).
- Ventaja: rapidísimo. Inconveniente: es un envoltorio de Chrome (TWA) y necesita tu dominio publicado.

## Opción B — GitHub Actions (APK real, sin Android Studio) ⭐ recomendada
1. Crea un repositorio en GitHub y sube **todo el contenido de esta carpeta** (conserva `.github/`).
2. Pestaña **Actions → "Build Android APK" → Run workflow** (también se lanza solo con cada push a `main`).
3. Al terminar (~5–8 min), abre la ejecución y descarga el artefacto
   **a-tale-of-the-ancient-world-debug-apk** (un .zip con el `.apk` dentro).
4. Pásalo al móvil e instálalo (Ajustes → permitir instalar apps de orígenes desconocidos).
- Los archivos del juego van dentro de la app: funciona **sin conexión** y el botón Atrás de
  Android está gestionado (cierra menús y ventanas, retrocede de pantalla y pide doble pulsación para salir).

## Opción C — En tu ordenador (Android Studio)
Requisitos: Node 22+, Android Studio "Otter" 2025.2.1 o superior (incluye el JDK y el SDK).
```bash
npm install
npm run build:web
npx cap add android          # solo la primera vez
npm run assets               # iconos y splash a partir de /assets
npx cap sync android
npx cap open android         # Android Studio -> Run (emulador o móvil con USB)
# o, por línea de comandos:
npm run apk                  # -> android/app/build/outputs/apk/debug/app-debug.apk
```
Tras cambiar el juego en `web/`: `npm run sync` y vuelve a compilar.

## Publicar en Google Play
- Play exige un **AAB firmado**. En Android Studio: *Build -> Generate Signed App Bundle*.
  Crea una keystore y **guárdala a salvo** (si la pierdes no podrás actualizar la app).
- Cambia `appId` en `capacitor.config.json` (`com.ataleoftheancientworld.app`) por el tuyo **antes** del
  primer `cap add android`: no se puede cambiar una vez publicada.
- Sube `versionCode`/`versionName` en `android/app/build.gradle` con cada versión.

## Notas
- Las partidas se guardan en el almacenamiento de la app (independiente del navegador). Si desinstalas
  la app, se pierde el guardado.
- Este APK es de **depuración** (para probar). Para repartirlo usa una build *release* firmada.
- Solo editas `web/` (código del juego) y `assets/` (icono y splash); `www/` y `android/` se generan.
