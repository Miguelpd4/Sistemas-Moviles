#!/usr/bin/env bash
# Renderiza cada pieza de piezas.html a PNG con Chrome sin ventana.
# Uso (Git Bash, desde la raíz del repo): bash marketing/redes/fuente/render.sh
# Chrome no lleva bien rutas con acentos, así que se copia todo a una carpeta temporal.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SRC="$ROOT/marketing/redes/fuente"
OUT="$ROOT/marketing/redes/png"
TMP="${TMPDIR:-/tmp}/copi-render"
CHROME="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"

rm -rf "$TMP" && mkdir -p "$TMP/fonts" "$TMP/png" "$OUT"
cp "$SRC/piezas.html" "$TMP/"
cp "$ROOT"/assets/fonts/*.otf "$TMP/fonts/"
TMPWIN="$(cygpath -m "$TMP")"

render() { # id ancho alto nombre
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --force-device-scale-factor=1 --virtual-time-budget=4000 --window-size="$2,$3" \
    --screenshot="$TMPWIN/png/$4.png" "file:///$TMPWIN/piezas.html?s=$1" >/dev/null 2>&1
  echo "ok  $4.png"
}

render avatar 1080 1080 00-perfil
render a1 1080 1350 01-quienes-somos-1
render a2 1080 1350 01-quienes-somos-2
render a3 1080 1350 01-quienes-somos-3
render a4 1080 1350 01-quienes-somos-4
render a5 1080 1350 01-quienes-somos-5
render b1 1080 1350 02-gasolina-1
render b2 1080 1350 02-gasolina-2
render b3 1080 1350 02-gasolina-3
render b4 1080 1350 02-gasolina-4
render b5 1080 1350 02-gasolina-5
render hero 1080 1350 03-toca-sube-viaja
render historia-encuesta 1080 1920 10-historia-encuesta
render dest-que-es 1080 1920 20-destacada-que-es
render dest-musica 1080 1920 21-destacada-musica
render dest-juegos 1080 1920 22-destacada-juegos
render dest-cuentas 1080 1920 23-destacada-cuentas
render dest-equipo 1080 1920 24-destacada-equipo

cp "$TMP"/png/*.png "$OUT/"
echo "PNG en $OUT"
