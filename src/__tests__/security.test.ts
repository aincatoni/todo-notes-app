import { describe, it, expect, beforeEach } from 'bun:test';
import { FakeCamera } from './fakes/FakeCamera';
import { FakeClock } from './fakes/FakeClock';
import { FakeDebugLogger } from './fakes/FakeDebugLogger';
import { FakeKeyValueStore } from './fakes/FakeKeyValueStore';
import { FakeNetwork } from './fakes/FakeNetwork';
import { FakePasswordHasher } from './fakes/FakePasswordHasher';
import { FakePermissions } from './fakes/FakePermissions';
import { FakePhotoFiles } from './fakes/FakePhotoFiles';
import { FakeSecureStore } from './fakes/FakeSecureStore';
import { SeqIdGenerator } from './fakes/SeqIdGenerator';
import { createFakeFetch } from './fakes/fakeFetch';
import { aTask } from './builders';
import { createHttpClient } from '../adapters/http';
import { createLocalAuthApi } from '../api/authApi';
import { isAppError } from '../domain/errors';
import { LOCKOUT_DURATION_MS } from '../domain/rateLimiter';
import {
  validateCoordinates,
  validateDescription,
  validatePassword,
  validateTitle,
  validateUsername,
} from '../domain/validators';
import { createAuthService } from '../services/authService';
import { createPermissionService } from '../services/permissionService';
import { createPhotoService } from '../services/photoService';
import { createTaskStorage } from '../storage/taskStorage';

describe('Suite de Seguridad TDD (SEC-01 .. SEC-07)', () => {
  let clock: FakeClock;
  let kvStore: FakeKeyValueStore;
  let secureStore: FakeSecureStore;
  let network: FakeNetwork;
  let hasher: FakePasswordHasher;

  beforeEach(() => {
    clock = new FakeClock(1700000000000);
    clock.useManualTimers(true);
    kvStore = new FakeKeyValueStore();
    secureStore = new FakeSecureStore();
    network = new FakeNetwork(true);
    hasher = new FakePasswordHasher();
  });

  function buildLocalStack() {
    const taskStorage = createTaskStorage(kvStore, hasher);
    const idGenerator = new SeqIdGenerator();
    const authApi = createLocalAuthApi({ taskStorage, clock, hasher });
    const authService = createAuthService({
      authApi,
      secureStore,
      taskStorage,
      network,
      clock,
      idGenerator,
      hasher,
    });
    return { taskStorage, authApi, authService };
  }

  it('SEC-01: users_v1 nunca contiene contraseñas en texto plano ni propiedad password', async () => {
    const { taskStorage, authService } = buildLocalStack();

    await authService.register({
      username: 'pia@ipss.cl',
      password: 'SuperSecretPassword99',
      displayName: 'Pia Alarcon',
    });

    const accounts = await taskStorage.getAccounts();
    const rawUsers = await kvStore.get('users_v1');

    expect(rawUsers).not.toBeNull();
    expect(rawUsers).not.toContain('SuperSecretPassword99');
    expect(rawUsers).not.toContain('emilyspass');
    expect(rawUsers).not.toContain('michaelwpass');
    expect(rawUsers).not.toContain('"password":');
    for (const account of accounts) {
      expect(account.password).toBeUndefined();
      expect(account.passwordHash.startsWith('sha256$')).toBe(true);
    }
  });

  it('SEC-02: dos cuentas con la misma contraseña generan hashes distintos y migra legacy U2', async () => {
    await kvStore.set(
      'users_v1',
      JSON.stringify([
        {
          id: 'u-legacy',
          username: 'legacyuser',
          password: 'SharedPassword!1',
          createdAt: 100,
        },
      ])
    );

    const { taskStorage, authService } = buildLocalStack();
    const migratedAccounts = await taskStorage.getAccounts();
    expect(migratedAccounts[0].password).toBeUndefined();

    await authService.register({
      username: 'newuser',
      password: 'SharedPassword!1',
    });

    const allAccounts = await taskStorage.getAccounts();
    expect(allAccounts).toHaveLength(2);
    expect(allAccounts[0].passwordHash).not.toBe(allAccounts[1].passwordHash);
    expect(await hasher.verify('SharedPassword!1', allAccounts[0].passwordHash)).toBe(true);
    expect(await hasher.verify('SharedPassword!1', allAccounts[1].passwordHash)).toBe(true);
  });

  it('SEC-03: protección contra fuerza bruta bloquea por 30 s tras 5 fallos sin afectar a otros usuarios', async () => {
    const { authService } = buildLocalStack();

    for (let i = 0; i < 5; i += 1) {
      await expect(authService.login('emilys', 'bad-pass')).rejects.toMatchObject({
        code: 'AUTH_INVALID_CREDENTIALS',
      });
    }

    await expect(authService.login('EMILYS', 'emilyspass')).rejects.toMatchObject({
      code: 'AUTH_RATE_LIMITED',
    });

    // Otro usuario no queda bloqueado
    const michaelSession = await authService.login('michaelw', 'michaelwpass');
    expect(michaelSession.user.username).toBe('michaelw');
    await authService.logout();

    // Tras vencer la ventana de 30 s, emilys vuelve a poder entrar
    clock.advance(LOCKOUT_DURATION_MS);
    const emilySession = await authService.login('emilys', 'emilyspass');
    expect(emilySession.user.username).toBe('emilys');
  });

  it('SEC-04: aislamiento estricto multiusuario (anti-IDOR) en tareas y fotos', async () => {
    const { taskStorage } = buildLocalStack();

    const taskA = aTask({ id: 'task-a1', userId: 'user-a', title: 'Secreto A' });
    const taskB = aTask({ id: 'task-b1', userId: 'user-b', title: 'Secreto B' });
    await taskStorage.saveTasks([taskA], 'user-a');
    await taskStorage.saveTasks([taskB], 'user-b');

    expect(await taskStorage.getTasks('user-a')).toEqual([taskA]);
    expect(await taskStorage.getTasks('user-b')).toEqual([taskB]);

    const fakeCamera = new FakeCamera();
    const fakePhotoFiles = new FakePhotoFiles();
    const fakePermissions = new FakePermissions();
    fakePermissions.setInitialState('camera', { status: 'granted', canAskAgain: true });
    fakeCamera.setNextCameraResult({
      canceled: false,
      assets: [{ uri: 'file:///cache/p1.jpg', width: 800, height: 600 }],
    });

    const photoService = createPhotoService({
      camera: fakeCamera,
      photoFiles: fakePhotoFiles,
      permissions: createPermissionService(fakePermissions, async () => true),
      clock,
    });

    const photo = await photoService.captureFromCamera({
      userId: 'user-a',
      taskId: 'task-a1',
    });
    expect(photo.uri).toContain('/photos/user-a/task-a1-');
    expect(photo.uri).not.toContain('user-b');
  });

  it('SEC-05: rechaza path traversal en photoService y taskStorage antes de tocar disco', async () => {
    const { taskStorage } = buildLocalStack();
    const fakeCamera = new FakeCamera();
    const fakePhotoFiles = new FakePhotoFiles();
    const fakePermissions = new FakePermissions();
    fakePermissions.setInitialState('camera', { status: 'granted', canAskAgain: true });
    fakePermissions.setInitialState('mediaLibrary', { status: 'granted', canAskAgain: true });

    const photoService = createPhotoService({
      camera: fakeCamera,
      photoFiles: fakePhotoFiles,
      permissions: createPermissionService(fakePermissions, async () => true),
      clock,
    });

    const maliciousSegments = ['../victim', '..\\victim', 'a/b', 'u\0x', '', '..'];

    for (const bad of maliciousSegments) {
      await expect(
        photoService.captureFromCamera({ userId: bad, taskId: 'task-1' })
      ).rejects.toMatchObject({ code: 'API_VALIDATION' });

      await expect(
        photoService.pickFromGallery({ userId: 'user-1', taskId: bad })
      ).rejects.toMatchObject({ code: 'API_VALIDATION' });

      await expect(taskStorage.getTasks(bad)).rejects.toMatchObject({
        code: 'API_VALIDATION',
      });
      await expect(taskStorage.saveTasks([], bad)).rejects.toMatchObject({
        code: 'API_VALIDATION',
      });
    }

    expect(fakeCamera.takePhotoCalls).toBe(0);
    expect(fakeCamera.pickFromGalleryCalls).toBe(0);
    expect(fakePhotoFiles.listUris()).toHaveLength(0);
  });

  it('SEC-06: aplica límites estrictos de entrada (fuzzing / longitudes / rangos)', () => {
    expect(validatePassword('a'.repeat(101)).valid).toBe(false);
    expect(validateTitle('t'.repeat(81)).valid).toBe(false);
    expect(validateDescription('d'.repeat(501)).valid).toBe(false);
    expect(validateUsername('admin; DROP TABLE users;').valid).toBe(false);
    expect(validateCoordinates(Number.NaN, 0)).toBe(false);
    expect(validateCoordinates(91, 0)).toBe(false);
    expect(validateCoordinates(0, -181)).toBe(false);
  });

  it('SEC-07: cero filtración de secretos en DebugLogger, HttpClient y AsyncStorage', async () => {
    const logger = new FakeDebugLogger(clock, true);
    logger.info('auth', 'Authorization: Bearer tok-secret-999', {
      password: 'my-raw-password',
      accessToken: 'jwt-access-secret',
      refreshToken: 'jwt-refresh-secret',
    });

    const serializedEvents = JSON.stringify(logger.events);
    expect(serializedEvents).not.toContain('my-raw-password');
    expect(serializedEvents).not.toContain('jwt-access-secret');
    expect(serializedEvents).not.toContain('jwt-refresh-secret');
    expect(serializedEvents).not.toContain('tok-secret-999');

    const fakeFetch = createFakeFetch();
    fakeFetch.enqueueJson(200, { ok: true });
    const http = createHttpClient({
      fetchFn: fakeFetch.fetch,
      network,
      clock,
      ownHosts: ['dummyjson.com'],
      getAccessToken: () => 'super-secret-bearer',
    });

    await http.request('https://api.open-meteo.com/v1/forecast');
    expect(fakeFetch.calls[0].headers['authorization']).toBeUndefined();

    let httpErr: unknown;
    try {
      await http.request('http://insecure.example.com/data');
    } catch (err) {
      httpErr = err;
    }
    expect(isAppError(httpErr) && httpErr.code).toBe('API_VALIDATION');

    const { authService } = buildLocalStack();
    const session = await authService.login('emilys', 'emilyspass');
    const kvSnapshot = JSON.stringify(kvStore.snapshot());
    expect(kvSnapshot).not.toContain(session.session.accessToken);
    expect(kvSnapshot).not.toContain(session.session.refreshToken ?? '');
    expect(kvSnapshot).not.toContain('emilyspass');
  });
});
