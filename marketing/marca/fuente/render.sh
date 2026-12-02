#!/usr/bin/env bash
# Exporta el logo de COPI (logo.html) a PNG con Chrome sin ventana.
# Uso (Git Bash, desde la raíz del repo): bash marketing/marca/fuente/render.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SRC="$ROOT/marketing/marca/fuente"
OUT="$ROOT/marketing/marca/png"
TMP="${TMPDIR:-/tmp}/copi-marca"
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"

rm -rf "$TMP" && mkdir -p "$TMP/fonts" "$TMP/png" "$OUT"
cp "$SRC/logo.html" "$TMP/"
cp "$ROOT"/assets/fonts/*.otf "$TMP/fonts/"
TMPWIN="$(cygpath -m "$TMP")"

render() { # id ancho alto nombre
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --default-background-color=00000000 --force-device-scale-factor=1 --virtual-time-budget=3000 \
    --window-size="$2,$3" --screenshot="$TMPWIN/png/$4.png" "file:///$TMPWIN/logo.html?s=$1" >/dev/null 2>&1
  echo "ok  $4.png"
}

render icono 1024 1024 copi-icono-app
render icono-redondeado 1024 1024 copi-icono-redondeado
render perfil 1080 1080 copi-perfil-redes
render simbolo-naranja 1024 1024 copi-simbolo-naranja
render simbolo-blanco 1024 1024 copi-simbolo-blanco
render simbolo-negro 1024 1024 copi-simbolo-negro
render horizontal-oscuro 1600 600 copi-logo-fondo-oscuro
render horizontal-claro 1600 600 copi-logo-fondo-claro
render horizontal-transparente 1600 600 copi-logo-transparente
render hoja 1920 1080 copi-hoja-de-marca

cp "$TMP"/png/*.png "$OUT/"
echo "PNG en $OUT"

# Iconos de la app (app.config.ts los lee de assets/images)
APP="$ROOT/assets/images"
mkdir -p "$TMP/app"
app() { # id ancho alto nombre [escala]
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --default-background-color=00000000 --force-device-scale-factor="${5:-1}" --virtual-time-budget=3000 \
    --window-size="$2,$3" --screenshot="$TMPWIN/app/$4.png" "file:///$TMPWIN/logo.html?s=$1" >/dev/null 2>&1
  echo "ok  assets/images/$4.png"
}
cp "$OUT/copi-icono-app.png" "$APP/icon.png"
app app-fondo 512 512 android-icon-background
app app-frente 512 512 android-icon-foreground
app app-mono 432 432 android-icon-monochrome
app app-splash 512 512 splash-icon
app app-favicon 480 480 favicon 0.1
cp "$TMP"/app/*.png "$APP/"
