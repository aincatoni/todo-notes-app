# todo-notes-app v3 — Brief

> Qué se construye, para quién y qué debe hacer en la Evaluación 3. Dominio, reglas de seguridad y matriz de pruebas en `Domain.md`, tecnología y emuladores en `Stack.md`, ejecución por fases con TDD en `Plan.md`.

> [!IMPORTANT]
> **Actualización de alcance comunicada por el docente (clase sincrónica Unidad 3):**
> - Se mantiene la continuidad sobre el mismo proyecto **`todo-notes-app`** (Expo SDK 58 + React Native 0.88 + TypeScript + `bun test`), consolidado ahora en la raíz de `DESARROLLO DE APLICACIONES MÓVILES`.
> - El foco de la rúbrica de la Unidad 3 está en **configuración de emuladores multiplataforma (30 pts)**, **depuración y rendimiento (40 pts)** y **pruebas automatizadas en emuladores con Appium (30 pts)**, complementado con **pruebas unitarias y de seguridad**.
> - La conexión con **APIs externas / servicios web** es explícitamente **opcional** (descartada del alcance para esta entrega) a fin de priorizar la estabilidad offline-first, la seguridad local y la automatización E2E en Android e iOS.

## 1. Contexto académico

| Campo | Valor |
|---|---|
| Asignatura | Desarrollo de Aplicaciones Móviles (`IF204`) |
| Evaluación | Sumativa Unidad 3 — *"Es momento de explorar el mundo"* (30 % de la nota final, 100 pts, exigencia 60 % = nota 4,0) |
| Docente | Boris Marcelo Belmar Muñoz |
| Equipo | Pía Alarcón, Ain Cortés |
| Resultado de aprendizaje | Utilizar emuladores para probar y depurar aplicaciones móviles durante el proceso de desarrollo (configuración multiplataforma, depuración avanzada/rendimiento y pruebas automatizadas E2E) |
| Base | Proyecto unificado `todo-notes-app` (tag `entrega-u2`, Expo SDK 58 + React Native 0.88 + TypeScript + `bun test` con 155 pruebas unitarias/integración base) |

**Desviación autorizada y equivalencias tecnológicas:** el enunciado original menciona Ionic/Capacitor, Jest y Chrome DevTools, pero el docente autorizó mantener **React Native + Expo SDK 58** con sus herramientas equivalentes para Development Build nativo:
- Ionic/Capacitor Emulators (`ionic cap run`) → **Development Builds nativos** (`expo run:android` / `expo run:ios`) en **Android Studio Emulator (AVD)** y **Xcode iOS Simulator**
- Chrome DevTools / inspección híbrida → **React Native DevTools / Hermes Inspector**, **Perf Monitor**, `adb logcat` y `xcrun simctl spawn booted log stream`
- Jest → **`bun test --coverage`** (suite TDD unitaria, integración y seguridad sobre Puertos y Adaptadores)
- Appium → **Appium 2** (`UiAutomator2` + `XCUITest`) orquestado con **WebdriverIO v9**

## 2. Resumen

La aplicación `todo-notes-app v2` (lista de tareas multiusuario offline-first con cámara, galería, archivos privados, GPS, permisos incrementales y sesión en `expo-secure-store`) evoluciona hacia **`todo-notes-app v3`** mediante cuatro pilares:
1. **Unificación del proyecto** en la raíz de `DESARROLLO DE APLICACIONES MÓVILES/todo-notes-app` (conservando historial Git y tags `entrega-u1` y `entrega-u2`).
2. **Endurecimiento y pruebas de seguridad con TDD**: hashing criptográfico con *salt* para contraseñas locales (`expo-crypto`), protección contra fuerza bruta (*rate-limiting* en login), protección contra *path traversal*, logger seguro sin filtración de secretos y script de auditoría estática.
3. **Entorno multi-emulador y depuración avanzada**: configuración de 2 perfiles Android (AVD) y 2 perfiles iOS (Simulator), scripts reproducibles de escenarios (GPS, modo avión, permisos, rotación) y bitácora técnica de hallazgos de depuración y rendimiento (`docs/Debugging_Log.md`).
4. **Automatización E2E real con Appium 2**: instrumentación determinista de controles con `testID` y suite de 7 especificaciones E2E ejecutables en Android Emulator e iOS Simulator sobre Development Builds nativos.

## 3. Objetivos evaluables (mapeados a la Rúbrica Unidad 3)

| # | Objetivo | Indicador de rúbrica / requisito | Peso / Alcance |
|---|---|---|---|
| `O1` | Configurar emuladores Android (2 AVDs) e iOS (2 Simulators) con Development Builds nativos y scripts de escenarios (GPS, offline, permisos, rotación) | Configura emuladores en diferentes plataformas y versiones asegurando múltiples escenarios de uso | **30 pts** |
| `O2` | Aplicar técnicas avanzadas de depuración y profiling (RN DevTools/Hermes, Perf Monitor, `adb logcat`, `simctl log`, estrés 50+ tareas, logger seguro) resolviendo defectos reales | Implementa técnicas de depuración en emuladores mejorando estabilidad y rendimiento | **40 pts** |
| `O3` | Diseñar y ejecutar suite automatizada E2E con Appium 2 + WebdriverIO (Page Object Model, `UiAutomator2` + `XCUITest`, 7 specs) + suite TDD `bun test --coverage` | Realiza pruebas automatizadas en emuladores para asegurar la calidad continua | **30 pts** |
| `O4` | Endurecer autenticación y datos locales con TDD (hashing con salt en `users_v1`, *rate-limiting*, sanitización de rutas, suite de seguridad y auditoría estática) | Requisitos transversales de seguridad, protección de datos y auditoría del encargo | **Transversal (TDD)** |

## 4. Alcance funcional

### 4.1 Heredado de Unidad 1 y Unidad 2 (conservado sin regresiones)
- CRUD completo de tareas (crear, editar, completar, eliminar), filtros (`Todas` / `Pendientes` / `Completadas`) y búsqueda en tiempo real.
- Autenticación y registro local multiusuario offline (`LoginScreen`), aislamiento estricto por `userId` (`tasks_v2:<userId>`, `photos/<userId>/...`), persistencia de sesión en `expo-secure-store` y cierre de sesión.
- Cámara, galería en almacenamiento privado (`expo-file-system`), captura GPS no bloqueante (`expo-location`) con enlace a Mapas y gestión incremental de permisos con *rationale* y redirección a Ajustes.
- Base de **155 pruebas automatizadas** en `bun test` (`97.80 %` cobertura de líneas).

### 4.2 Nuevo en Unidad 3
1. **Seguridad y auditoría TDD**:
   - `PasswordHasher` (`expo-crypto`): hashing SHA-256 iterado con *salt* aleatorio por cuenta y migración automática transparente de cuentas *legacy* de U2 (`users_v1`).
   - `LoginRateLimiter`: bloqueo temporal tras 5 intentos fallidos consecutivos de login por usuario (`AUTH_RATE_LIMITED`).
   - `DebugLogger`: registro estructurado activo solo en desarrollo (`__DEV__`) con redacción recursiva de secretos (`password`, `passwordHash`, `accessToken`, `refreshToken`, `token`, `secret`).
   - Hardening contra *path traversal* en `userId` y rutas de fotos + suite `security.test.ts` + script `audit:security`.
2. **Emuladores multiplataforma (Android + iOS) y Development Builds**:
   - Definición de identificadores nativos en `app.json` (`com.ipss.todonotesapp`) y compilación local (`expo run:android` / `expo run:ios`).
   - Scripts de automatización de escenarios en emuladores (`scripts/emulators/android-scenarios.sh` e `ios-scenarios.sh`) para simular coordenadas GPS, modo avión, reseteo de permisos y capturas.
3. **Depuración avanzada, profiling y estabilidad**:
   - Escenario de estrés (50+ tareas con miniaturas/ubicación), medición de FPS/JS thread, memoria, tiempos de arranque y logs nativos.
   - Corrección TDD de hallazgos reproducidos en emuladores (manejo sin cámara física en emulador, layout en pantallas compactas, re-renders o límites de memoria) documentada en `docs/Debugging_Log.md`.
4. **Instrumentación `TEST_IDS` y Suite E2E Appium 2 (`e2e/`)**:
   - Catálogo centralizado `src/constants/testIds.ts` conectado a todos los controles interactivos.
   - Page Object Model + 7 specs E2E ejecutados en `UiAutomator2` (Android) y `XCUITest` (iOS) con capturas automáticas por flujo.

### 4.3 Fuera de alcance
- Integración con servicios web o APIs externas REST (sincronización remota, importación desde backend, clima externo), Firebase Authentication, Auth0 y notificaciones push.

## 5. Escenarios de prueba en emuladores

| ID | Escenario | Plataforma(s) | Qué verifica |
|---|---|---|---|
| `ESC-01` | Login, validación y fuerza bruta | Android + iOS | Inicio con cuenta semilla, validación de errores, bloqueo tras 5 fallos (`AUTH_RATE_LIMITED`) y recuperación |
| `ESC-02` | Registro local y aislamiento multiusuario | Android + iOS | Crear cuenta nueva, crear tareas privadas, cerrar sesión, entrar con otro usuario y validar aislamiento total |
| `ESC-03` | CRUD completo y persistencia | Android + iOS | Crear, editar, completar, eliminar tarea y verificar persistencia tras reiniciar la app |
| `ESC-04` | Filtros y búsqueda en tiempo real | Android + iOS | Contadores dinámicos, tabs `Todas`/`Pendientes`/`Completadas` y filtro por texto |
| `ESC-05` | GPS simulado y enlace a Mapas | Android + iOS | Inyección de coordenadas (`adb emu geo fix` / `simctl location set`), precisión `±N m` e inmutabilidad al editar |
| `ESC-06` | Permisos incrementales y manejo sin cámara | Android + iOS | Rationale previo, denegación/bloqueo (`Ajustes`), alternativa de galería y fallback seguro sin cámara física |
| `ESC-07` | Modo offline, reinicio y estrés (50+ tareas) | Android + iOS | Modo avión persistiendo sesión `SecureStore` y fluidez de scroll/render con carga de estrés |

## 6. Entregables

1. **Repositorio Git unificado (`todo-notes-app`, rama `unidad3` → PR → `main`, tag `entrega-u3`)**: código fuente, suite `bun test` ampliada, suite `e2e/` Appium + WebdriverIO, `scripts/`, `docs/` sincronizado (incluyendo `Debugging_Log.md`) y commits TDD (`test:` → `feat:`/`fix:`).
2. **Informe de entrega PDF (`EVU3_APELLIDO_NOMBRE.pdf`)**: máximo 6 páginas, fuente Arial 12, interlineado 1,15, alineación justificada, páginas numeradas y portada institucional, con evidencia de emuladores, técnicas de depuración, resultados de Appium y pruebas de seguridad.
3. **README.md actualizado**: resumen técnico v3, comandos de ejecución de emuladores/Appium/auditoría y capturas reales de ejecución en `Capturas/u3/`.
4. **Paquete del código del proyecto en formato `.rar`**: conforme a las instrucciones del formato de entrega.

## 7. Criterios de éxito (checklist final)

- [ ] Proyecto consolidado en la raíz de `DESARROLLO DE APLICACIONES MÓVILES/todo-notes-app` sin rutas duplicadas y con historial Git intacto (`entrega-u1`, `entrega-u2`).
- [ ] Cero contraseñas en texto plano en `users_v1` (todas con `passwordHash` + salt único, incluida migración de semillas y cuentas previas) y *rate-limiting* activo en login.
- [ ] Suite `bun test --coverage` >= 80 % (manteniendo o superando el nivel de U2, con pruebas de hashing, rate-limiting, `DebugLogger`, seguridad `SEC-01..SEC-08` y `TEST_IDS`).
- [ ] `bun --bun x tsc --noEmit`, `bun --bun x expo lint` y `bun run audit:security` con 0 errores.
- [ ] Emuladores Android (2 AVDs) e iOS (2 Simulators) configurados con Development Builds nativos funcionales y escenarios simulados documentados.
- [ ] Bitácora de depuración y optimización (`docs/Debugging_Log.md`) con hallazgos reales reproducidos, causa raíz, solución TDD y métricas Antes/Después.
- [ ] Suite Appium 2 + WebdriverIO (7 specs E2E) ejecutada con 100 % de éxito en Android Emulator e iOS Simulator y evidencia capturada en `Capturas/u3/`.
- [ ] Informe PDF (`EVU3_APELLIDO_NOMBRE.pdf` <= 6 páginas) y archivo `.rar` listos para entrega en plataforma.
