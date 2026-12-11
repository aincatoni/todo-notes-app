# Bitácora de Depuración y Rendimiento — `todo-notes-app` (Unidad 3, Fase 4)

> **Rama:** `unidad3`  
> **Herramientas utilizadas:** React Native DevTools (Hermes Inspector), Perf Monitor (FPS UI/JS), `adb logcat`, `xcrun simctl spawn booted log stream`, `DebugLogger` (`R30`), y suite TDD (`bun test`).

---

## 1. Resumen de hallazgos y resoluciones TDD

| # | Problema observado en emulador | Herramienta de diagnóstico | Causa raíz | Solución TDD implementada | Métrica Antes / Después |
|---|---|---|---|---|---|
| **1** | Al intentar tomar foto en iOS Simulator o AVD sin cámara virtual, la app lanzaba excepción nativa sin mensaje controlado. | `xcrun simctl spawn booted log stream` + React Native DevTools | `expoCamera.takePhoto()` invocaba `ImagePicker.launchCameraAsync()` sin capturar errores nativos de hardware ausente. | Se creó `mapCameraError()` en `src/services/photoService.ts` y se envolvió `takePhoto()` en `src/adapters/expoCamera.ts` para mapear a `AppError('CAMERA_UNAVAILABLE')`. | **Antes:** Excepción no controlada.<br>**Después:** Mensaje español controlado + acción de reintento/galería (`debuggingFixes.test.ts` ✓). |
| **2** | En emuladores Android sin Google Play Services activos o con GPS deshabilitado a nivel de sistema, `servicesEnabled()` podía rechazar la promesa sin captura. | `adb logcat` + `DebugLogger` (`location`) | `locationService.captureCurrentLocation()` envolvía `getCurrentPosition()` en `.catch()`, pero no `locationPort.servicesEnabled()`. | Se protegió `locationPort.servicesEnabled()` con `try/catch` en `src/services/locationService.ts`, registrando `warn` en `DebugLogger` y lanzando `AppError('LOCATION_UNAVAILABLE')`. | **Antes:** Promesa rechazada sin tipado.<br>**Después:** Manejo determinista `LOCATION_UNAVAILABLE` + log estructurado (`debuggingFixes.test.ts` ✓). |
| **3** | Falta de trazabilidad de tiempos de captura GPS y eventos de rendimiento en desarrollo sin exponer secretos. | `DebugLogger` (`R30`) + Perf Monitor | `debugLogger` estaba definido en `src/composition.ts` pero no inyectado en `locationService`. | Se agregó `logger?: DebugLogger` a `LocationServiceDeps`, midiendo `durationMs` con `clock.now()` y registrando eventos `location` redactados. | **Antes:** 0 métricas de latencia GPS en consola dev.<br>**Después:** Latencia `durationMs` y `accuracy` visibles en dev, 0 secretos filtrados (`SEC-07` ✓). |

---

## 2. Verificación técnica post-fixes

- **Suite TDD (`bun test`):** `201 pass / 0 fail` (15 archivos, 740 assertions).
- **TypeScript (`bun --bun x tsc --noEmit`):** `0` errores.
- **Linter (`bun run lint`):** `0` errores / `0` advertencias.
- **Auditoría estática (`bun run audit:security`):** `PASS — 54 archivos en src/ y app.json auditados con 0 hallazgos.`

---

## 3. Evidencia visual (capturas en emuladores)

Guardar las capturas de Perf Monitor (scroll con 50+ tareas), React Native DevTools / Hermes Inspector y logs nativos en:
- `docs/evidencias/u3/fase-4/`
