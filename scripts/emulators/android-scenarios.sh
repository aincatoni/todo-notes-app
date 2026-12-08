#!/usr/bin/env bash
set -euo pipefail

APP_ID="com.ipss.todonotesapp"
ACTION="${1:-help}"
ADB_BIN="$(command -v adb || echo "$HOME/Library/Android/sdk/platform-tools/adb")"

usage() {
  cat <<EOF
Uso: $0 <comando> [args]

Comandos disponibles:
  gps <lat> <lon>         Fija coordenadas GPS en el emulador Android (ej: -33.4489 -70.6693)
  offline <on|off>        Activa o desactiva modo avión
  reset-permissions       Resetea todos los permisos de ${APP_ID}
  grant-location          Concede permiso de ubicación en primer plano
  grant-camera            Concede permiso de cámara
  rotate <portrait|land>  Cambia orientación (portrait=0, land=1)
  screenshot <ruta.png>   Guarda captura de pantalla desde el emulador
  logs                    Muestra logcat filtrado por PID de ${APP_ID}
EOF
}

case "$ACTION" in
  gps)
    LAT="${2:--33.4489}"
    LON="${3:--70.6693}"
    # adb emu geo fix espera <longitude> <latitude>
    adb emu geo fix "$LON" "$LAT"
    echo "[android] GPS fijado en lat=$LAT, lon=$LON"
    ;;
  offline)
    MODE="${2:-on}"
    if [[ "$MODE" == "on" ]]; then
      adb shell cmd connectivity airplane-mode enable
      echo "[android] Modo avión ACTIVADO"
    else
      adb shell cmd connectivity airplane-mode disable
      echo "[android] Modo avión DESACTIVADO"
    fi
    ;;
  reset-permissions)
    adb shell pm reset-permissions "$APP_ID"
    echo "[android] Permisos reseteados para $APP_ID"
    ;;
  grant-location)
    adb shell pm grant "$APP_ID" android.permission.ACCESS_FINE_LOCATION
    echo "[android] Permiso ACCESS_FINE_LOCATION concedido"
    ;;
  grant-camera)
    adb shell pm grant "$APP_ID" android.permission.CAMERA
    echo "[android] Permiso CAMERA concedido"
    ;;
  rotate)
    ORIENT="${2:-portrait}"
    adb shell settings put system accelerometer_rotation 0
    if [[ "$ORIENT" == "land" ]]; then
      adb shell settings put system user_rotation 1
      echo "[android] Orientación: landscape"
    else
      adb shell settings put system user_rotation 0
      echo "[android] Orientación: portrait"
    fi
    ;;
  screenshot)
    OUT="${2:-docs/evidencias/u3/fase-3/android-screenshot.png}"
    mkdir -p "$(dirname "$OUT")"
    adb exec-out screencap -p > "$OUT"
    echo "[android] Captura guardada en $OUT"
    ;;
  logs)
    PID="$(adb shell pidof -s "$APP_ID" || true)"
    if [[ -z "$PID" ]]; then
      echo "[android] $APP_ID no está en ejecución"
      exit 1
    fi
    adb logcat --pid="$PID"
    ;;
  *)
    usage
    ;;
esac
