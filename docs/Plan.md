# todo-notes-app v3 — Plan de ejecución por fases con TDD

> **Estado del proyecto:** 📋 **PLANIFICADO — PENDIENTE DE REVISIÓN Y APROBACIÓN**
>
> **Referencias y rutas unificadas:**
> - Repositorio local unificado: `/Users/aincatoni/Universidad/2026/T3/DESARROLLO DE APLICACIONES MÓVILES/todo-notes-app`
> - Repositorio GitHub: `https://github.com/aincatoni/todo-notes-app` (base: `main`, tag `entrega-u2`; rama objetivo U3: `unidad3`, tag objetivo: `entrega-u3`)
> - Documentos de planificación: `/Users/aincatoni/Universidad/2026/T3/DESARROLLO DE APLICACIONES MÓVILES/Unidad3/eva/entrega/` (a sincronizar con `docs/` en Fase 0)
> - Evidencia visual U3: `docs/evidencias/u3/` (organizada por `fase-3/`, `fase-4/`, `fase-6/`)

---

## 1. Metodología de trabajo

1. **TDD estricto (`Red → Green → Refactor`)** en todo cambio de dominio, seguridad, almacenamiento, servicios y catálogo de selectores, respaldado por pares de commits en Git (`test(...):` → `feat(...):` / `fix(...):`).
2. **Validación en emuladores multiplataforma** (**Android Emulator AVD** y **Xcode iOS Simulator** con Development Builds nativos) mediante scripts reproducibles y capturas por fase.
3. **Sin regresiones sobre U1 + U2**: la suite base de 155 pruebas unitarias/integración debe mantenerse 100 % verde en cada fase antes de avanzar a la siguiente.
4. **Cobertura de la Rúbrica U3 (100 pts) + Seguridad TDD**: el plan cubre íntegramente Emuladores (30 pts), Depuración y Rendimiento (40 pts), Pruebas Automatizadas en Emuladores con Appium 2 (30 pts) y el endurecimiento de seguridad requerido por el encargo.

---

## 2. Plan detallado por fases

### Fase 0 — Rama `unidad3`, sincronización `docs/` y configuración base de Build Nativo
- **Objetivo:** Preparar el repositorio unificado para el desarrollo de la Unidad 3 sin alterar `main` (`entrega-u2`).
- **Actividades:**
  1. Crear rama `unidad3` desde `main` (`git checkout -b unidad3`).
  2. Sincronizar `Brief.md`, `Domain.md`, `Stack.md` y `Plan.md` aprobados hacia `docs/`.
  3. Configurar `ios.bundleIdentifier` (`"com.ipss.todonotesapp"`) y `android.package` (`"com.ipss.todonotesapp"`) en `app.json`.
  4. Instalar `expo-crypto` mediante `bunx expo install expo-crypto`.
  5. Verificar baseline completo (`bun test --coverage`, `tsc`, `expo lint`, `expo-doctor`).
- **Archivos tocados:** `app.json`, `package.json`, `bun.lock`, `docs/{Brief,Domain,Stack,Plan}.md`.
- **Criterio de salida:** Rama `unidad3` activa, `155 pass / 0 fail`, `tsc` y `lint` en 0 errores.

---

### Fase 1 — Seguridad TDD: `PasswordHasher` (SHA-256 + salt) y `LoginRateLimiter`
- **Objetivo:** Eliminar cualquier almacenamiento o comparación de contraseñas en texto plano (`R26`, `R27`) y mitigar fuerza bruta en login (`R28`).
- **Pruebas TDD primero (Red):**
  - `src/__tests__/hasher.test.ts`: generación de formato `sha256$<iter>$<salt>$<digest>`, *salts* distintos para la misma clave, verificación positiva/negativa y rechazo de hashes malformados.
  - `src/__tests__/rateLimiter.test.ts`: 5 intentos fallidos consecutivos disparan bloqueo de 30 s (`AUTH_RATE_LIMITED`) con `FakeClock`, reinicio tras éxito o expiración, aislamiento por usuario (*case-insensitive*).
  - Actualizar `src/__tests__/errors.test.ts` (14 códigos incluyendo `AUTH_RATE_LIMITED`), `validators.test.ts` (límite máximo 100 chars en contraseña), `authApi.test.ts`, `authService.test.ts` y `taskStorage.test.ts` (migración automática de cuentas *legacy* U2).
- **Implementación (Green):**
  - `src/ports/hasher.ts`, `src/adapters/expoPasswordHasher.ts`, `src/__tests__/fakes/FakePasswordHasher.ts`.
  - `src/domain/rateLimiter.ts`.
  - Actualizar `src/types/auth.ts` (`LocalAccount` con `passwordHash` y soporte de migración *legacy*), `src/types/errors.ts`, `src/domain/errors.ts`, `src/domain/validators.ts`.
  - Actualizar `src/storage/taskStorage.ts`, `src/api/authApi.ts`, `src/services/authService.ts` y `src/composition.ts`.
- **Verificación:** `bun test --coverage`, `bun --bun x tsc --noEmit`, `bun --bun x expo lint`.
- **Criterio de salida:** 0 contraseñas en texto plano en `users_v1`, migración legacy probada, commits `test(security):` + `feat(security):`.

---

### Fase 2 — Suite TDD de Seguridad (`SEC-01..SEC-08`), `DebugLogger` seguro y Auditoría Estática
- **Objetivo:** Implementar trazabilidad segura en desarrollo (`R30`), endurecer rutas contra *path traversal* (`R29`) y automatizar auditorías de seguridad en el repositorio.
- **Pruebas TDD primero (Red):**
  - `src/__tests__/debugLogger.test.ts`: silencio total cuando `isDev = false`, redacción recursiva de `password`, `passwordHash`, `accessToken`, `refreshToken`, `authorization`, `token`, `secret`.
  - `src/__tests__/security.test.ts`: casos `SEC-01` a `SEC-07` (no plaintext passwords, anti-IDOR entre usuarios, *path traversal* `../` en `photoService`/`userId`, fuzzing de entradas largas/caracteres de control, no filtración en logs ni `AsyncStorage`).
- **Implementación (Green):**
  - `src/ports/logger.ts`, `src/domain/debugLogger.ts`, `src/adapters/devLogger.ts`, `src/__tests__/fakes/FakeDebugLogger.ts`.
  - Validación estricta de segmentos de ruta en `src/domain/validators.ts`, `src/services/photoService.ts` y `src/adapters/fileSystemPhotos.ts`.
  - `scripts/security-audit.ts` + script `"audit:security"` en `package.json` (`SEC-08`).
- **Verificación:** `bun test --coverage`, `bun run audit:security`, `tsc`, `expo lint`.
- **Criterio de salida:** Todas las pruebas `SEC-01..SEC-08` aprobadas, auditoría estática en 0 hallazgos, cobertura >= 90 %.

---

### Fase 3 — Configuración Multi-Emulador (Android + iOS) y Development Builds Nativos
- **Objetivo:** Cubrir el indicador de **Emuladores multiplataforma (30 pts)** con 2 perfiles Android, 2 perfiles iOS, builds nativos funcionales y scripts de escenarios.
- **Actividades:**
  1. Verificar y completar perfiles: 2 AVDs Android (`Medium_Phone_API_37.0` + 2.º perfil de pantalla compacta / API distinta) y 2 Simulators iOS (levantando/verificando `CoreSimulatorService` en Xcode).
  2. Generar builds nativos locales (`bunx expo run:android` y `bunx expo run:ios`) verificando que la app abra directamente en `LoginScreen`.
  3. Crear scripts de simulación reproducible: `scripts/emulators/android-scenarios.sh` e `ios-scenarios.sh` (GPS, modo avión, reset/grant permisos, rotación y captura de pantalla).
  4. Ejecutar smoke manual en los 4 perfiles y guardar capturas en `docs/evidencias/u3/fase-3/`.
- **Criterio de salida:** `.apk` y `.app` instalados y corriendo en emuladores Android e iOS con scripts de escenarios operativos y evidencia visual.

---

### Fase 4 — Depuración Avanzada, Profiling de Rendimiento y Estabilidad en Emuladores
- **Objetivo:** Cubrir el indicador de **Depuración y Rendimiento (40 pts)** detectando, diagnosticando y resolviendo defectos reales en emuladores mediante herramientas avanzadas.
- **Actividades:**
  1. Instrumentar puntos clave con `DebugLogger` (tiempos de carga, eventos de auth, permisos, GPS y media).
  2. Ejecutar sesiones de depuración en emulador Android e iOS usando:
     - **React Native DevTools / Hermes Inspector** (inspección de hooks, memoria y profiler JS).
     - **Perf Monitor** (FPS de UI/JS durante scroll con **50+ tareas** en `FlatList`).
     - **`adb logcat` / `xcrun simctl spawn booted log stream`** (análisis de logs nativos).
  3. Reproducir y corregir con TDD al menos 3 hallazgos concretos (ej.: manejo graceful sin cámara física en emulador, ajuste de layout/teclado en pantalla compacta, optimización de renderizado/estabilidad bajo carga o timeout GPS).
  4. Documentar todo en `docs/Debugging_Log.md` con tabla **Problema → Herramienta → Causa raíz → Solución TDD → Métrica Antes/Después** y capturas en `docs/evidencias/u3/fase-4/`.
- **Criterio de salida:** `docs/Debugging_Log.md` completo, fixes con pruebas TDD pasando y capturas de DevTools / Perf Monitor / logs guardadas.

---

### Fase 5 — Instrumentación `TEST_IDS` y Configuración de Appium 2 + WebdriverIO
- **Objetivo:** Preparar selectores deterministas en la app y levantar la infraestructura de automatización E2E multiplataforma.
- **Pruebas TDD primero (Red):**
  - `src/__tests__/testIds.test.ts`: valida que todos los identificadores en `TEST_IDS` son strings no vacíos, siguen convención consistente y **no tienen duplicados**.
- **Implementación (Green):**
  - Crear `src/constants/testIds.ts` y agregar `testID` (manteniendo `accessibilityLabel`) en `App.tsx`, `LoginScreen.tsx`, `Header.tsx`, `TaskFilterBar.tsx`, `TaskItem.tsx`, `TaskModal.tsx`, `PhotoPicker.tsx`, `PhotoPreviewModal.tsx`, `LocationBadge.tsx`, `PermissionRationale.tsx` y `EmptyState.tsx`.
  - Instalar dependencias de Appium 2 y WebdriverIO v9 (`appium`, `appium-uiautomator2-driver`, `appium-xcuitest-driver`, `@wdio/cli`, `@wdio/local-runner`, `@wdio/mocha-framework`, `@wdio/spec-reporter`, `tsx`).
  - Configurar `e2e/wdio.shared.conf.ts`, `e2e/wdio.android.conf.ts`, `e2e/wdio.ios.conf.ts`, `e2e/helpers/` y Page Objects (`e2e/pages/`).
  - Ejecutar primer smoke test Appium conectando con el emulador.
- **Criterio de salida:** `testIds.test.ts` verde, `tsc`/`lint`/`bun test` verdes y smoke test de Appium abriendo `LoginScreen` correctamente.

---

### Fase 6 — Suite E2E Automatizada con Appium en Emuladores (Android + iOS)
- **Objetivo:** Cubrir el indicador de **Pruebas Automatizadas en Emuladores (30 pts)** con una suite robusta y repetible en ambas plataformas.
- **Actividades:**
  1. Implementar los 7 specs E2E definidos en `Domain.md §4.1`:
     - `01-auth-login-security.e2e.ts`
     - `02-register-multiuser.e2e.ts`
     - `03-tasks-crud.e2e.ts`
     - `04-filter-search.e2e.ts`
     - `05-gps-location.e2e.ts`
     - `06-camera-permissions.e2e.ts`
     - `07-offline-stability.e2e.ts`
  2. Ejecutar `bun run e2e:android` y `bun run e2e:ios` completos, asegurando independencia entre pruebas (reseteo de estado/permisos entre specs).
  3. Capturar screenshots automáticos de cierre de cada spec y salidas de consola WebdriverIO en `docs/evidencias/u3/fase-6/`.
- **Criterio de salida:** 7 / 7 specs E2E pasando en Android Emulator e iOS Simulator sin intervención manual.

---

### Fase 7 — Cierre, Informe PDF (`EVU3_APELLIDO_NOMBRE.pdf`), `README.md`, PR y tag `entrega-u3`
- **Objetivo:** Consolidar toda la evidencia técnica y académica conforme al formato de entrega oficial.
- **Actividades:**
  1. Ejecutar verificación final completa: `bun test --coverage`, `tsc --noEmit`, `expo lint`, `audit:security`, `e2e:android`, `e2e:ios`.
  2. Actualizar `README.md` con guía de emuladores, comandos Appium, resumen de seguridad TDD, tabla de depuración y capturas `docs/evidencias/u3/`.
  3. Sincronizar `docs/` ↔ `Unidad3/eva/entrega/` con los resultados y métricas finales reales.
  4. Redactar y exportar el informe **`EVU3_APELLIDO_NOMBRE.pdf`** (máximo 6 páginas, Arial 12, interlineado 1,15, justificado, páginas numeradas, portada institucional).
  5. Empaquetar el código del proyecto en formato `.rar` (excluyendo artefactos pesados regenerables si corresponde o según instrucción de entrega), abrir PR `unidad3 → main`, mergear y crear tag `entrega-u3`.
- **Criterio de salida:** Entrega completa validada, `main` actualizado con tag `entrega-u3`, informe PDF y archivo `.rar` listos en `Unidad3/eva/entrega/`.

---

## 3. Matriz de trazabilidad: Rúbrica Unidad 3 (100 pts) ↔ Fases

| Indicador de Rúbrica | Puntaje máximo | Cómo se demuestra nivel Sobresaliente | Fases que lo cubren |
|---|---|---|---|
| **Configura emuladores** para probar en diferentes plataformas y SO asegurando múltiples escenarios | **30 pts** | 2 AVDs Android + 2 Simulators iOS con Development Builds nativos + scripts de simulación (GPS, modo avión, permisos, rotación) y evidencia visual | **Fase 3** y **Fase 6** |
| **Implementa técnicas de depuración** usando emuladores para identificar y resolver errores, mejorando estabilidad y rendimiento | **40 pts** | Uso documentado de RN DevTools/Hermes, Perf Monitor, `adb logcat` y `simctl log`; bitácora `Debugging_Log.md` con hallazgos reales, causa raíz, fixes TDD y métricas Antes/Después bajo estrés | **Fase 1**, **Fase 2** y **Fase 4** |
| **Realiza pruebas automatizadas en emuladores** para asegurar calidad continua | **30 pts** | Suite TDD `bun test --coverage` (unitaria + seguridad `SEC-01..SEC-08` + `audit:security`) + suite Appium 2 / WebdriverIO (7 specs E2E con Page Objects corriendo en Android e iOS) | **Fase 1**, **Fase 2**, **Fase 5** y **Fase 6** |

---

## 4. Resumen de estado de fases

| Fase | Estado | Evidencia / Entregable clave |
|---|---|---|
| **Fase 0** — Rama `unidad3`, `docs/` y `app.json` nativo | `[x]` Completada | Rama `unidad3`, `expo-crypto`, baseline 155 pass |
| **Fase 1** — `PasswordHasher` (SHA-256 + salt) y `LoginRateLimiter` | `[x]` Completada | `hasher.test.ts`, `rateLimiter.test.ts`, migración `users_v1` (170 pass, 97.18 % líneas) |
| **Fase 2** — `DebugLogger` seguro, `security.test.ts` y `audit:security` | `[x]` Completada | `SEC-01..SEC-08`, anti *path traversal*, 198 pass, 97.42 % líneas, 0 hallazgos |
| **Fase 3** — Multi-emulador (Android + iOS) y Development Builds | `[x]` Completada | 2 AVDs + 2 Simulators, scripts escenarios, `docs/evidencias/u3/fase-3/` |
| **Fase 4** — Depuración avanzada, profiling y `Debugging_Log.md` | `[x]` Completada | RN DevTools/Perf Monitor/logs, fixes TDD, `docs/evidencias/u3/fase-4/` |
| **Fase 5** — `TEST_IDS` y setup Appium 2 + WebdriverIO | `[x]` Completada | `testIds.test.ts`, Page Objects, smoke Appium |
| **Fase 6** — Suite E2E Appium (7 specs en Android + iOS) | `[x]` Completada | 7/7 specs pasando en ambos SO, `docs/evidencias/u3/fase-6/` |
| **Fase 7** — Informe PDF (<= 6 págs), `.rar`, `README.md` y tag `entrega-u3` | `[ ]` Pendiente | `EVU3_APELLIDO_NOMBRE.pdf`, `.rar`, PR a `main`, tag `entrega-u3` |
