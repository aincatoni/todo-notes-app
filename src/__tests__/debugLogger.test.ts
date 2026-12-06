import { describe, it, expect, beforeEach } from 'bun:test';
import { FakeClock } from './fakes/FakeClock';
import {
  REDACTED_VALUE,
  createDebugLogger,
  redactSensitiveMeta,
  scrubBearerTokens,
} from '../domain/debugLogger';
import { DebugEvent } from '../ports/logger';

describe('DebugLogger (R30)', () => {
  let clock: FakeClock;
  let emitted: DebugEvent[];

  beforeEach(() => {
    clock = new FakeClock(1700000000000);
    emitted = [];
  });

  it('guarda silencio total cuando isDev = false sin invocar el sink', () => {
    const logger = createDebugLogger({
      isDev: false,
      clock,
      sink: (event) => emitted.push(event),
    });

    logger.debug('auth', 'Debug msg', { user: 'emilys' });
    logger.info('tasks', 'Info msg');
    logger.warn('permissions', 'Warn msg');
    logger.error('location', 'Error msg');
    logger.log('perf', 'info', 'Perf msg', { ms: 12 });

    expect(emitted).toHaveLength(0);
  });

  it('emite eventos estructurados cuando isDev = true usando el Clock inyectado', () => {
    const logger = createDebugLogger({
      isDev: true,
      clock,
      sink: (event) => emitted.push(event),
    });

    logger.info('tasks', 'Tareas cargadas', { count: 12, userId: '1' });

    expect(emitted).toHaveLength(1);
    expect(emitted[0]).toEqual({
      timestamp: 1700000000000,
      category: 'tasks',
      level: 'info',
      message: 'Tareas cargadas',
      meta: { count: 12, userId: '1' },
    });
  });

  it('redacta recursivamente claves sensibles (objetos anidados y arreglos)', () => {
    const logger = createDebugLogger({
      isDev: true,
      clock,
      sink: (event) => emitted.push(event),
    });

    logger.debug('auth', 'Intento de login', {
      username: 'emilys',
      password: 'plain-password',
      passwordHash: 'sha256$10000$salt$digest',
      nested: {
        accessToken: 'jwt-access-123',
        refreshToken: 'jwt-refresh-456',
        Authorization: 'Bearer secret-abc',
        apiSecret: 'my-secret',
        customToken: 'tok-xyz',
      },
      items: [{ token: 'inner-tok', safe: 'ok' }],
    });

    expect(emitted).toHaveLength(1);
    const meta = emitted[0].meta as Record<string, unknown>;
    expect(meta.username).toBe('emilys');
    expect(meta.password).toBe(REDACTED_VALUE);
    expect(meta.passwordHash).toBe(REDACTED_VALUE);

    const nested = meta.nested as Record<string, unknown>;
    expect(nested.accessToken).toBe(REDACTED_VALUE);
    expect(nested.refreshToken).toBe(REDACTED_VALUE);
    expect(nested.Authorization).toBe(REDACTED_VALUE);
    expect(nested.apiSecret).toBe(REDACTED_VALUE);
    expect(nested.customToken).toBe(REDACTED_VALUE);

    const items = meta.items as Array<Record<string, unknown>>;
    expect(items[0].token).toBe(REDACTED_VALUE);
    expect(items[0].safe).toBe('ok');
  });

  it('limpia tokens Bearer embebidos en mensajes y valores string', () => {
    const logger = createDebugLogger({
      isDev: true,
      clock,
      sink: (event) => emitted.push(event),
    });

    logger.warn('auth', 'Header inválido: Bearer abc.def.ghi en petición', {
      headerDump: 'Bearer super-secret-jwt-999',
    });

    expect(emitted[0].message).not.toContain('abc.def.ghi');
    expect(emitted[0].message).toContain(REDACTED_VALUE);
    expect(emitted[0].meta?.headerDump).toBe(`Bearer ${REDACTED_VALUE}`);
    expect(scrubBearerTokens('Bearer xyz123')).toBe(`Bearer ${REDACTED_VALUE}`);
  });

  it('tolera referencias circulares en meta sin lanzar excepción', () => {
    const circular: Record<string, unknown> = { ok: true, password: '123' };
    circular.self = circular;

    const redacted = redactSensitiveMeta(circular);
    expect(redacted.ok).toBe(true);
    expect(redacted.password).toBe(REDACTED_VALUE);
    expect(redacted.self).toBe('[Circular]');
  });
});
