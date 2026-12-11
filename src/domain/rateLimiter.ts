import { Clock } from '../ports/clock';
import { createAppError } from './errors';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30_000;

export interface LoginAttemptState {
  usernameKey: string;
  failedAttempts: number;
  lockedUntil: number | null;
}

export interface LoginRateLimiterOptions {
  maxAttempts?: number;
  lockoutMs?: number;
}

export interface LoginRateLimiter {
  assertAllowed(username: string): void;
  recordFailure(username: string): LoginAttemptState;
  recordSuccess(username: string): void;
  getState(username: string): LoginAttemptState | null;
  reset(username?: string): void;
}

function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

/** Creates an in-memory per-user login rate limiter using an injected Clock. */
export function createLoginRateLimiter(
  clock: Clock,
  options?: LoginRateLimiterOptions
): LoginRateLimiter {
  const maxAttempts = options?.maxAttempts ?? MAX_FAILED_ATTEMPTS;
  const lockoutMs = options?.lockoutMs ?? LOCKOUT_DURATION_MS;
  const states = new Map<string, LoginAttemptState>();

  const pruneIfExpired = (key: string, nowMs: number): LoginAttemptState | null => {
    const existing = states.get(key);
    if (!existing) {
      return null;
    }
    if (existing.lockedUntil !== null && nowMs >= existing.lockedUntil) {
      states.delete(key);
      return null;
    }
    return existing;
  };

  return {
    assertAllowed(username: string): void {
      const key = normalizeUsernameKey(username);
      const active = pruneIfExpired(key, clock.now());
      if (active && active.lockedUntil !== null) {
        throw createAppError('AUTH_RATE_LIMITED', {
          usernameKey: key,
          lockedUntil: active.lockedUntil,
        });
      }
    },

    recordFailure(username: string): LoginAttemptState {
      const key = normalizeUsernameKey(username);
      const nowMs = clock.now();
      const current = pruneIfExpired(key, nowMs);
      const failedAttempts = (current?.failedAttempts ?? 0) + 1;
      const lockedUntil =
        failedAttempts >= maxAttempts ? nowMs + lockoutMs : null;

      const next: LoginAttemptState = {
        usernameKey: key,
        failedAttempts,
        lockedUntil,
      };
      states.set(key, next);
      return { ...next };
    },

    recordSuccess(username: string): void {
      states.delete(normalizeUsernameKey(username));
    },

    getState(username: string): LoginAttemptState | null {
      const key = normalizeUsernameKey(username);
      const active = pruneIfExpired(key, clock.now());
      return active ? { ...active } : null;
    },

    reset(username?: string): void {
      if (username === undefined) {
        states.clear();
        return;
      }
      states.delete(normalizeUsernameKey(username));
    },
  };
}
