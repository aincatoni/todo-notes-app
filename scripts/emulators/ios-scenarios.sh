#!/usr/bin/env bash
set -euo pipefail

APP_ID="com.ipss.todonotesapp"
APP_NAME="todonotesapp"
ACTION="${1:-help}"

usage() {
  cat <<EOF
Uso: $0 <comando> [args]

Comandos disponibles:
  gps <lat> <lon>         Fija coordenadas GPS en el Simulator iOS booted (ej: -33.4489 -70.6693)
  reset-permissions       Resetea permisos de privacidad para ${APP_ID}
  grant-location          Concede permiso de ubicación
  grant-photos            Concede permiso de fotos
  screenshot <ruta.png>   Guarda captura de pantalla desde el Simulator iOS booted
  logs                    Muestra log stream filtrado por ${APP_NAME}
EOF
}

case "$ACTION" in
  gps)
    LAT="${2:--33.4489}"
    LON="${3:--70.6693}"
    xcrun simctl location booted set "${LAT},${LON}"
    echo "[ios] GPS fijado en lat=$LAT, lon=$LON"
    ;;
  reset-permissions)
    xcrun simctl privacy booted reset all "$APP_ID"
    echo "[ios] Permisos reseteados para $APP_ID"
    ;;
  grant-location)
    xcrun simctl privacy booted grant location "$APP_ID"
    echo "[ios] Permiso location concedido"
    ;;
  grant-photos)
    xcrun simctl privacy booted grant photos "$APP_ID"
    echo "[ios] Permiso photos concedido"
    ;;
  screenshot)
    OUT="${2:-docs/evidencias/u3/fase-3/ios-screenshot.png}"
    mkdir -p "$(dirname "$OUT")"
    xcrun simctl io booted screenshot "$OUT"
    echo "[ios] Captura guardada en $OUT"
    ;;
  logs)
    xcrun simctl spawn booted log stream --predicate "process == \"${APP_NAME}\""
    ;;
  *)
    usage
    ;;
esac
