# todo-notes-app v3 — Dominio, Seguridad y Contrato de Pruebas

> Lenguaje común, entidades actualizadas, invariantes de seguridad, validaciones y matriz de pruebas automatizadas (TDD + E2E Appium). Hereda el modelo de Unidad 2 (100 % offline-first en el dispositivo).

## 1. Lenguaje común

Se mantienen los términos base de la Unidad 2 (`Usuario`, `Cuenta local`, `Sesión`, `Tarea`, `Foto adjunta`, `Ubicación`) y se incorporan los siguientes conceptos de seguridad, depuración y automatización:

| Término | Significado |
|---|---|
| **Hash de contraseña (`passwordHash`)** | Derivación criptográfica unidireccional (`sha256$<iteraciones>$<saltHex>$<digestHex>`) generada mediante `expo-crypto` con *salt* aleatorio por cuenta. Reemplaza el almacenamiento de contraseñas en texto plano. |
| **Salt** | Cadena aleatoria única de 16 bytes (32 caracteres hex) generada por usuario para impedir ataques con tablas arcoíris (*rainbow tables*) o hashes idénticos entre cuentas con la misma clave. |
| **Rate Limiter de login** | Mecanismo en memoria que contabiliza fallos consecutivos por nombre de usuario normalizado y bloquea temporalmente nuevos intentos ante fuerza bruta (`AUTH_RATE_LIMITED`). |
| **Evento de depuración (`DebugEvent`)** | Registro estructurado emitido exclusivamente en entorno de desarrollo (`__DEV__`) por `DebugLogger` tras redactar recursivamente credenciales y tokens. |
| **Auditoría de seguridad** | Verificación automatizada (pruebas `security.test.ts` + análisis estático `audit:security`) que comprueba ausencia de secretos hardcodeados, HTTP inseguro, filtración en logs y *path traversal*. |
| **Escenario de emulación** | Estado controlado en Android Emulator o iOS Simulator (coordenadas GPS inyectadas, modo avión, permisos reseteados, rotación o volumen alto de datos) para probar la app de forma reproducible. |
| **Identificador de prueba (`testID`)** | Atributo estable e independiente del idioma/estilo asignado desde `src/constants/testIds.ts` para localizar componentes en Appium (`resource-id` en Android / `accessibilityIdentifier` en iOS). |

## 2. Modelo de dominio actualizado

```mermaid
erDiagram
  USER ||--o| SESSION : mantiene
  LOCAL_ACCOUNT ||--|| USER : autentica
  USER ||--o| LOGIN_ATTEMPT_STATE : limita
  USER ||--o{ TASK : posee
  TASK ||--o| PHOTO : adjunta
  TASK ||--o| GEO_LOCATION : registra
```

### 2.1 Cambios y nuevas entidades respecto a Unidad 2

#### `LocalAccount` v3 (almacenamiento local `users_v1`)
| Campo | Tipo | Nota |
|---|---|---|
| `id` | `string` | Identificador único estable de la cuenta |
| `username` | `string` | Único (*case-insensitive*), 3–30 caracteres |
| `passwordHash` | `string` | Formato `sha256$<iteraciones>$<saltHex>$<digestHex>` (**nunca** texto plano) |
| `password` *(legacy)* | `string?` | Campo obsoleto de U2; solo tolerado durante lectura única para migrar cuentas existentes a `passwordHash` |
| `displayName` | `string?` | Nombre visible opcional |
| `createdAt` | `number` | Epoch ms |

#### `LoginAttemptState` (estado en memoria del `LoginRateLimiter`)
| Campo | Tipo | Nota |
|---|---|---|
| `usernameKey` | `string` | `username.trim().toLowerCase()` |
| `failedAttempts` | `number` | Contador consecutivo de fallos (`0..5`) |
| `lockedUntil` | `number \| null` | Epoch ms hasta el cual se rechaza el intento (`null` si no está bloqueado) |

#### `DebugEvent` (`src/ports/logger.ts`)
| Campo | Tipo | Nota |
|---|---|---|
| `timestamp` | `number` | Epoch ms proveniente de `Clock` |
| `category` | `'auth' \| 'tasks' \| 'permissions' \| 'media' \| 'location' \| 'perf'` | Subsistemas trazables |
| `level` | `'debug' \| 'info' \| 'warn' \| 'error'` | Severidad del evento |
| `message` | `string` | Descripción breve sin secretos |
| `meta` | `Record<string, unknown>?` | Metadatos sanitizados (claves sensibles reemplazadas por `[REDACTED]`) |

#### `AppErrorCode` (14 códigos tipados)
Se conservan los 13 códigos de la Unidad 2 (`PERMISSION_DENIED`, `PERMISSION_BLOCKED`, `CAMERA_UNAVAILABLE`, `CAPTURE_CANCELLED`, `LOCATION_UNAVAILABLE`, `LOCATION_TIMEOUT`, `NETWORK_OFFLINE`, `NETWORK_TIMEOUT`, `AUTH_INVALID_CREDENTIALS`, `AUTH_EXPIRED`, `API_VALIDATION`, `API_SERVER`, `API_BAD_RESPONSE`) y se añade:
- **`AUTH_RATE_LIMITED`**: `{ action: 'inform', message: 'Demasiados intentos fallidos. Espera unos segundos antes de volver a intentarlo.' }`

## 3. Reglas de negocio e invariantes

Las reglas **`R1`–`R10`** (sesión, aislamiento multiusuario, tareas, foto y GPS) y **`R22`–`R25`** (permisos incrementales y ubicación únicamente `whenInUse`) de la Unidad 2 **se mantienen íntegramente vigentes**. Se añaden las siguientes reglas para Unidad 3:

- **R26 (Hashing obligatorio con salt y migración segura):** Toda contraseña almacenada en `users_v1` (cuentas nuevas y semillas `emilys` / `michaelw`) debe persistirse como `passwordHash` con *salt* aleatorio único y estiramiento iterado (mínimo `10.000` iteraciones SHA-256 mediante `PasswordHasher`). Si se detecta una cuenta *legacy* con `password` en texto plano de U2, al leer o autenticar exitosamente se migra automáticamente a `passwordHash` y se elimina el campo `password`.
- **R27 (Longitud acotada de contraseña):** La contraseña debe tener entre **6 y 100 caracteres** (previene claves triviales y abuso de CPU durante el proceso de hashing iterado).
- **R28 (Protección contra fuerza bruta en autenticación):** Al alcanzar **5 intentos fallidos consecutivos** para un mismo `username` (*case-insensitive*), `authService.login` bloquea nuevos intentos para ese usuario durante **30.000 ms (30 s)** lanzando `AUTH_RATE_LIMITED` antes de evaluar credenciales. Un inicio de sesión exitoso o el vencimiento de la ventana reinicia el contador.
- **R29 (Protección contra *path traversal* y aislamiento estricto):** Todo `userId` y nombre de archivo usado para persistencia de fotos (`photoService` / `fileSystemPhotos`) se valida contra segmentos peligrosos (`..`, `/`, `\`, `%2e`, bytes nulos). Ninguna operación puede leer ni borrar fuera de `tasks_v2:<userId>` ni `Paths.document/photos/<userId>/`.
- **R30 (Depuración segura sin filtración de secretos):** `DebugLogger` solo emite eventos cuando `__DEV__ === true` (no-op en producción) y redacta de forma recursiva cualquier propiedad cuyo nombre coincida con `password`, `passwordHash`, `accessToken`, `refreshToken`, `authorization`, `token` o `secret`.
- **R31 (Testabilidad determinista cross-platform):** Todo elemento interactivo relevante en `LoginScreen`, `App`, `Header`, `TaskFilterBar`, `TaskItem`, `TaskModal`, `PhotoPicker`, `PhotoPreviewModal`, `LocationBadge`, `PermissionRationale` y `EmptyState` debe exponer un `testID` único definido en `src/constants/testIds.ts`, manteniendo su `accessibilityLabel` en español.

## 4. Matriz de pruebas automatizadas

### 4.1 Suite E2E en Emuladores (Appium 2 + WebdriverIO)

| ID | Spec (`e2e/specs/`) | Flujo cubierto | Aserciones clave |
|---|---|---|---|
| `E2E-01` | `01-auth-login-security.e2e.ts` | Login válido, error de credenciales y bloqueo por fuerza bruta | Muestra error ante clave errónea, bloquea al 6.º intento tras 5 fallos (`AUTH_RATE_LIMITED`) y permite entrar con cuenta válida |
| `E2E-02` | `02-register-multiuser.e2e.ts` | Registro de cuenta local + aislamiento entre usuarios | Usuario A crea tarea; cierra sesión; Usuario B inicia sesión y **no** ve tareas de Usuario A; Usuario A regresa y conserva su tarea |
| `E2E-03` | `03-tasks-crud.e2e.ts` | Crear, completar, editar y eliminar tarea | Actualiza contadores en header, cambia estado completada, edita título/descripción y elimina con confirmación |
| `E2E-04` | `04-filter-search.e2e.ts` | Filtros (`Todas`/`Pendientes`/`Completadas`) y búsqueda | Lista filtrada coincide con estado y texto buscado; botón limpiar filtro restaura estado |
| `E2E-05` | `05-gps-location.e2e.ts` | Simulación de coordenadas GPS en emulador | Coordenadas inyectadas (`adb emu geo fix` / `simctl location set`) aparecen en tarjeta y permanecen inmutables al editar título |
| `E2E-06` | `06-camera-permissions.e2e.ts` | Permisos incrementales y fallback multimedia | Muestra *rationale* antes del diálogo nativo; ante denegación ofrece alternativa de galería o redirige a Ajustes si está bloqueado |
| `E2E-07` | `07-offline-stability.e2e.ts` | Modo avión, reinicio de app y estrés (50+ tareas) | Sesión persiste en `SecureStore` sin red; creación/scroll de lista cargada no provoca cierres ni errores fatales |

### 4.2 Suite de Seguridad y Auditoría TDD (`src/__tests__/security.test.ts` + `scripts/security-audit.ts`)

| ID | Prueba | Regla verificada | Qué comprueba |
|---|---|---|---|
| `SEC-01` | Sin contraseñas en texto plano | `R26` | `users_v1` tras registrar o sembrar cuentas nunca contiene `password` plano ni la clave ingresada en `JSON.stringify(accounts)` |
| `SEC-02` | Hash + salt único y verificación | `R26` | Dos cuentas con la misma contraseña producen `passwordHash` distintos; migración U2→U3 elimina `password` legacy |
| `SEC-03` | Protección contra fuerza bruta | `R28` | 5 fallos consecutivos bloquean el usuario por 30 s (`AUTH_RATE_LIMITED`) usando `FakeClock`; otro usuario no queda bloqueado |
| `SEC-04` | Aislamiento multiusuario (anti-IDOR) | `R2`, `R29` | Usuario B no lee, edita ni elimina tareas ni fotos de Usuario A |
| `SEC-05` | Anti *path traversal* en fotos y `userId` | `R29` | Rechaza `../`, `..\`, `/` y nombres vacíos en `photoService` / `validateSafeSegment` |
| `SEC-06` | Validación estricta y límites de entrada | `R5`, `R27` | Rechaza contraseñas `> 100` chars, títulos `> 80`, descripciones `> 500`, coordenadas `NaN`/`Infinity` o fuera de rango |
| `SEC-07` | Cero filtración de secretos en logs/almacén | `R3`, `R30` | `DebugLogger`, `httpClient` y `AsyncStorage` jamás exponen tokens ni contraseñas en texto claro |
| `SEC-08` | Auditoría estática de código y configuración | Transversal | `scripts/security-audit.ts` verifica 0 `console.log` en `src/` (salvo adaptador `devLogger`), 0 `http://` productivos, 0 secretos hardcodeados y sin permisos de ubicación en segundo plano en `app.json` |

## 5. Validaciones actualizadas

| Campo | Regla | Mensaje / Comportamiento |
|---|---|---|
| Título | 1–80 caracteres tras `trim` | `"Ingresa un título (máx. 80 caracteres)"` |
| Descripción | <= 500 caracteres | `"Máximo 500 caracteres"` |
| Usuario | 3–30 caracteres, `[a-zA-Z0-9._@-]` | `"Usuario inválido"` |
| Contraseña | **6–100 caracteres** | `< 6`: `"Mínimo 6 caracteres"` / `> 100`: `"Máximo 100 caracteres"` |
| Confirmar contraseña | Igual a contraseña al crear cuenta | `"Las contraseñas no coinciden"` |
| Segmento de ruta (`userId` / archivo) | Sin `..`, `/`, `\`, ni caracteres de control | Lanza `API_VALIDATION` / rechaza operación |
| Coordenadas | Latitud `-90..90`, longitud `-180..180`, finitos | Descarta lectura inválida |

## 6. Persistencia local actualizada

| Clave / ruta | Contenido | Almacén | Cambio en v3 |
|---|---|---|---|
| `users_v1` | `LocalAccount[]` con `passwordHash` | `AsyncStorage` | Migra cuentas semilla y *legacy* de texto plano a `passwordHash` con salt |
| `tasks_v2:<userId>` | `Task[]` propias del usuario | `AsyncStorage` | Sin cambios estructurales (100 % compatible con v2) |
| `lastUser_v1` | `{ id, username, displayName? }` | `AsyncStorage` | Sin cambios (sin secretos) |
| `session_v1` | `{ user, session }` | **`expo-secure-store`** | Keychain / Keystore cifrado por el SO |
| `Paths.document/photos/<userId>/<taskId>-<ts>.jpg` | Fotos privadas del usuario | `expo-file-system` | Validación estricta anti *path traversal* sobre `userId` y nombre |
