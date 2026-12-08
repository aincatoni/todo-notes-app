# todo-notes-app v3 — Stack Tecnológico, Emuladores y Automatización

> Tecnologías, configuración de Development Builds nativos, matriz de emuladores Android/iOS, herramientas de depuración, Puertos y Adaptadores y pipeline de pruebas TDD + Appium.

## 1. Resumen del stack

| Capa | Tecnología | Estado en v3 |
|---|---|---|
| Framework | React Native 0.88 + **Expo SDK 58** (React 19, Nueva Arquitectura) | Activo (Heredado) |
| Lenguaje | TypeScript 6 (`strict`) | Activo (Heredado) |
| Build nativo / Emuladores | Continuous Native Generation (`expo prebuild` + `expo run:android` / `expo run:ios`) | **Nuevo (U3)** |
| Criptografía local | **`expo-crypto`** (SHA-256 + `getRandomBytesAsync` para salt y hashing iterado) | **Nuevo (U3)** |
| Almacenamiento y seguridad | `@react-native-async-storage/async-storage`, `expo-file-system`, `expo-secure-store` | Activo (Heredado) |
| Periféricos y red | `expo-image-picker`, `expo-location`, `expo-network` | Activo (Heredado) |
| Pruebas unitarias / seguridad | **`bun test --coverage`** + `bunfig.toml` (umbral >= 80 %) | Ampliado (U3) |
| Automatización E2E en emuladores | **Appium 2** (`UiAutomator2` + `XCUITest`) + **WebdriverIO v9** (`@wdio/cli`, Mocha) | **Nuevo (U3)** |
| Depuración y profiling | React Native DevTools / Hermes Inspector, Perf Monitor, `adb logcat`, `simctl log stream` | **Nuevo (U3)** |
| Linter, tipado y auditoría | ESLint 9 (`expo lint`), `tsc --noEmit`, `scripts/security-audit.ts` | Ampliado (U3) |

## 2. Equivalencia declarada: Encargo U3 (Ionic/Jest/Appium) → Stack implementado

| Elemento del encargo / cuaderno U3 | Equivalente implementado en `todo-notes-app v3` |
|---|---|
| Emulador Android / iOS Ionic (`ionic cap run`) | Development Build nativo (`bunx expo run:android` / `bunx expo run:ios`) sobre Android AVD y Xcode iOS Simulator |
| Chrome DevTools / depuración híbrida | React Native DevTools (Hermes), Performance Monitor, `adb logcat` y `xcrun simctl spawn booted log stream` |
| Jest (unitarias, integración y seguridad) | `bun test --coverage` con arquitectura Puertos y Adaptadores, *fakes* deterministas y suite `security.test.ts` |
| Appium (pruebas automatizadas en emuladores) | Appium 2 (`appium-uiautomator2-driver` + `appium-xcuitest-driver`) + WebdriverIO v9 con Page Object Model |

## 3. Configuración de Development Build nativo (CNG)

Conforme a `AGENTS.md`, las carpetas nativas `android/` e `ios/` **se generan automáticamente** mediante Continuous Native Generation y permanecen en `.gitignore`:

1. **Identificadores nativos en `app.json`**:
   - `expo.ios.bundleIdentifier`: `"com.ipss.todonotesapp"`
   - `expo.android.package`: `"com.ipss.todonotesapp"`
2. **Módulo criptográfico SDK 58**:
   ```bash
   bunx expo install expo-crypto
   ```
3. **Estrategia de lanzamiento determinista para Appium**:
   - Se compila el Development Build estándar **sin `expo-dev-client` launcher UI** (o con bundle JS embebido en build `Release`/`Debug` local directo) para que al abrir el `.apk` o `.app` en el emulador la app arranque directamente en `LoginScreen`, sin pantallas de selección de servidor que bloqueen los drivers de Appium.
   - Comandos base:
     - Android: `bunx expo run:android` (genera `android/app/build/outputs/apk/debug/app-debug.apk`)
     - iOS: `bunx expo run:ios` (genera `ios/build/Build/Products/Debug-iphonesimulator/todonotesapp.app`)

## 4. Matriz de Emuladores en macOS y Simulación de Escenarios

### 4.1 Perfiles de dispositivos configurados

| Plataforma | Perfil | Uso principal | Notas del entorno local |
|---|---|---|---|
| **Android** | `Medium_Phone_API_37.0` (AVD existente) | Suite E2E Appium completa + depuración | Instalado en `~/Library/Android/sdk` y `~/.android/avd/` |
| **Android** | `Compact_Phone_API_34` (2.º AVD pantalla compacta / API distinta) | Pruebas de compatibilidad multi-versión y layout | Creado con `avdmanager` / Android Studio |
| **iOS** | Simulator iPhone estándar (Xcode SDK actual) | Suite E2E Appium XCUITest + depuración | Gestionado vía `xcrun simctl` (requiere `CoreSimulatorService` activo) |
| **iOS** | Simulator iPhone compacto / modelo alternativo | Pruebas de compatibilidad de pantalla y SafeArea | Verificación de responsividad y `KeyboardAvoidingView` |

### 4.2 Comandos de simulación reproducible de escenarios

| Escenario | Android (`adb` / `emulator`) | iOS (`xcrun simctl`) |
|---|---|---|
| Fijar ubicación GPS (ej. Santiago) | `adb emu geo fix -70.6693 -33.4489` | `xcrun simctl location booted set -33.4489,-70.6693` |
| Modo avión / sin red | `adb shell cmd connectivity airplane-mode enable` | Simulación vía estado de red macOS / `NetworkPort` o pérdida de interfaz |
| Resetear permisos nativos | `adb shell pm reset-permissions com.ipss.todonotesapp` | `xcrun simctl privacy booted reset all com.ipss.todonotesapp` |
| Conceder permiso específico | `adb shell pm grant com.ipss.todonotesapp android.permission.ACCESS_FINE_LOCATION` | `xcrun simctl privacy booted grant location com.ipss.todonotesapp` |
| Capturar pantalla de evidencia | `adb exec-out screencap -p > captura.png` | `xcrun simctl io booted screenshot captura.png` |
| Logs filtrados de la app | `adb logcat --pid=$(adb shell pidof -s com.ipss.todonotesapp)` | `xcrun simctl spawn booted log stream --predicate 'process == "todonotesapp"'` |

Se proveerán scripts automatizados en `scripts/emulators/android-scenarios.sh` e `ios-scenarios.sh` para ejecutar estos escenarios de manera consistente.

## 5. Arquitectura (Puertos y Adaptadores + Capa E2E)

```mermaid
flowchart TD
  E2E["Suite Appium 2 + WebdriverIO (e2e/)"] -.->|UiAutomator2 / XCUITest| UI["UI Instrumentada (testID + accessibilityLabel)"]
  UI --> H["Hooks: useAuth, useTasks, usePermissions"]
  H --> S["Dominio y Servicios (puros): taskRules, validators, errors, rateLimiter, debugLogger, authService, photoService, locationService"]
  S --> P["Puertos: PasswordHasher, DebugLogger, PermissionPort, CameraPort, LocationPort, PhotoFiles, KeyValueStore, SecureStore, NetworkPort, Clock, IdGenerator"]
  P --> A["Adaptadores Expo/RN: expoPasswordHasher, devLogger, expoPermissions, expoCamera, expoLocation, fileSystemPhotos, asyncStorageStore, secureSessionStore, expoNetwork"]
```

### Puertos nuevos y actualizados en Unidad 3

| Puerto (`src/ports/`) | Adaptador real (`src/adapters/`) | Doble de prueba (`src/__tests__/fakes/`) | Responsabilidad |
|---|---|---|---|
| `PasswordHasher` (`hasher.ts`) | `expoPasswordHasher.ts` (`expo-crypto`) | `FakePasswordHasher.ts` | Generación de *salt* aleatorio, hashing SHA-256 iterado y verificación en tiempo constante |
| `DebugLogger` (`logger.ts`) | `devLogger.ts` (activo solo en `__DEV__`) | `FakeDebugLogger.ts` | Registro estructurado con redacción de claves sensibles |
| *(Heredados U2)* | `expoPermissions`, `expoCamera`, `fileSystemPhotos`, `expoLocation`, `asyncStorageStore`, `secureSessionStore`, `expoNetwork`, `systemClock`, `defaultIdGenerator` | `FakePermissions`, `FakeCamera`, `FakePhotoFiles`, `FakeLocation`, `FakeKeyValueStore`, `FakeSecureStore`, `FakeNetwork`, `FakeClock`, `SeqIdGenerator` | Contratos de hardware, almacenamiento y tiempo determinista |

## 6. Estructura de carpetas objetivo (`todo-notes-app/`)

```text
/Users/aincatoni/Universidad/2026/T3/DESARROLLO DE APLICACIONES MÓVILES/todo-notes-app/
├─ App.tsx                              # UI instrumentada con TEST_IDS
├─ app.json                             # bundleIdentifier + package + permisos en español
├─ bunfig.toml                          # coverageThreshold = 0.8
├─ eslint.config.js                     # ESLint 9 + eslint-config-expo
├─ package.json                         # scripts test, lint, audit:security, e2e:android, e2e:ios
├─ docs/evidencias/
│  ├─ u2/                               # Evidencia heredada U2
│  └─ u3/                               # Evidencia por fases U3 (emuladores, debugging, Appium)
├─ docs/
│  ├─ Brief.md / Domain.md / Stack.md / Plan.md
│  └─ Debugging_Log.md                  # Bitácora de hallazgos, profiling y métricas Antes/Después
├─ scripts/
│  ├─ security-audit.ts                 # Análisis estático (secretos, http://, console.*, permisos)
│  └─ emulators/
│     ├─ android-scenarios.sh           # GPS, modo avión, reset permisos, captura Android
│     └─ ios-scenarios.sh               # GPS, privacidad, captura iOS Simulator
├─ e2e/
│  ├─ wdio.shared.conf.ts               # Configuración compartida WebdriverIO + Mocha
│  ├─ wdio.android.conf.ts              # Capabilities UiAutomator2 (.apk)
│  ├─ wdio.ios.conf.ts                  # Capabilities XCUITest (.app)
│  ├─ helpers/                          # Selectores cross-platform (~testId), esperas, screenshots
│  ├─ pages/                            # LoginPage, TaskListPage, TaskModalPage, PermissionOverlay
│  └─ specs/                            # 01-auth-login-security .. 07-offline-stability (.e2e.ts)
└─ src/
   ├─ constants/testIds.ts              # Catálogo único TEST_IDS
   ├─ ports/                            # + hasher.ts, logger.ts
   ├─ domain/                           # + rateLimiter.ts, debugLogger.ts
   ├─ adapters/                         # + expoPasswordHasher.ts, devLogger.ts
   ├─ api/                              # authApi.ts (verificación vía PasswordHasher)
   ├─ storage/                          # taskStorage.ts (migración legacy → passwordHash)
   ├─ services/                         # authService.ts (+ rate limiter), photoService.ts (+ anti path traversal)
   └─ __tests__/
      ├─ fakes/                         # + FakePasswordHasher.ts, FakeDebugLogger.ts
      └─ *.test.ts                      # + hasher, rateLimiter, debugLogger, security, testIds
```

## 7. Depuración, auditoría y comandos de verificación

### Flujo de depuración en emuladores
1. **React Native DevTools / Hermes**: inspección de estado de hooks, red local, árbol de componentes y profiling de JavaScript al ejecutar la carga de estrés (50+ tareas).
2. **Performance Monitor**: monitoreo en tiempo real de FPS de UI/JS y uso de memoria durante scroll de `FlatList` y apertura de `TaskModal`.
3. **Logs nativos (`adb logcat` / `simctl log stream`)**: detección de advertencias nativas, rechazos de promesas no capturados o fallos de permisos/cámara en emuladores.

### Comandos estándar de calidad
- `bun test --coverage` — Suite unitaria, integración y seguridad TDD (umbral mínimo 80 %).
- `bun --bun x tsc --noEmit` — Verificación estricta de tipos TypeScript.
- `bun --bun x expo lint` — Análisis estático ESLint.
- `bun run audit:security` — Auditoría estática de seguridad sobre `src/` y `app.json`.
- `bun run e2e:android` — Suite Appium 2 completa sobre Android Emulator.
- `bun run e2e:ios` — Suite Appium 2 completa sobre iOS Simulator.
