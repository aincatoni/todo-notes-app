import { describe, it, expect, beforeEach } from 'bun:test';
import { FakeClock } from './fakes/FakeClock';
import { isAppError } from '../domain/errors';
import {
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  createLoginRateLimiter,
} from '../domain/rateLimiter';

describe('LoginRateLimiter (R28)', () => {
  let clock: FakeClock;

  beforeEach(() => {
    clock = new FakeClock(1700000000000);
  });

  it('permite hasta 4 intentos fallidos y bloquea tras 5 fallos consecutivos por 30 s', () => {
    const limiter = createLoginRateLimiter(clock);
    expect(MAX_FAILED_ATTEMPTS).toBe(5);
    expect(LOCKOUT_DURATION_MS).toBe(30_000);

    for (let i = 0; i < 4; i += 1) {
      expect(() => limiter.assertAllowed('emilys')).not.toThrow();
      const state = limiter.recordFailure('emilys');
      expect(state.failedAttempts).toBe(i + 1);
      expect(state.lockedUntil).toBeNull();
    }

    const lockedState = limiter.recordFailure('emilys');
    expect(lockedState.failedAttempts).toBe(5);
    expect(lockedState.lockedUntil).toBe(clock.now() + LOCKOUT_DURATION_MS);

    let caught: unknown;
    try {
      limiter.assertAllowed('emilys');
    } catch (err) {
      caught = err;
    }

    expect(isAppError(caught)).toBe(true);
    if (isAppError(caught)) {
      expect(caught.code).toBe('AUTH_RATE_LIMITED');
      expect(caught.action).toBe('inform');
    }
  });

  it('normaliza usuario (trim + case-insensitive) para evitar evasión por mayúsculas', () => {
    const limiter = createLoginRateLimiter(clock);

    limiter.recordFailure('Emilys');
    limiter.recordFailure(' emilys ');
    limiter.recordFailure('EMILYS');
    limiter.recordFailure('eMiLyS');
    limiter.recordFailure('emilys');

    let caught: unknown;
    try {
      limiter.assertAllowed('  EMILYS ');
    } catch (err) {
      caught = err;
    }

    expect(isAppError(caught) && caught.code).toBe('AUTH_RATE_LIMITED');
  });

  it('aísla el bloqueo por usuario sin afectar a otras cuentas', () => {
    const limiter = createLoginRateLimiter(clock);

    for (let i = 0; i < 5; i += 1) {
      limiter.recordFailure('emilys');
    }

    expect(() => limiter.assertAllowed('emilys')).toThrow();
    expect(() => limiter.assertAllowed('michaelw')).not.toThrow();
  });

  it('mantiene el bloqueo hasta 29.999 ms y desbloquea al cumplir los 30.000 ms', () => {
    const limiter = createLoginRateLimiter(clock);

    for (let i = 0; i < 5; i += 1) {
      limiter.recordFailure('emilys');
    }

    clock.advance(LOCKOUT_DURATION_MS - 1);
    expect(() => limiter.assertAllowed('emilys')).toThrow();

    clock.advance(1);
    expect(() => limiter.assertAllowed('emilys')).not.toThrow();
    expect(limiter.getState('emilys')).toBeNull();
  });

  it('reinicia el contador tras un inicio de sesión exitoso', () => {
    const limiter = createLoginRateLimiter(clock);

    limiter.recordFailure('emilys');
    limiter.recordFailure('emilys');
    limiter.recordFailure('emilys');
    expect(limiter.getState('emilys')?.failedAttempts).toBe(3);

    limiter.recordSuccess('EMILYS');
    expect(limiter.getState('emilys')).toBeNull();

    // Necesita otros 5 fallos completos para bloquearse
    for (let i = 0; i < 4; i += 1) {
      limiter.recordFailure('emilys');
    }
    expect(() => limiter.assertAllowed('emilys')).not.toThrow();
  });
});
