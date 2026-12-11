import { Clock } from '../ports/clock';
import {
  DebugCategory,
  DebugEvent,
  DebugLevel,
  DebugLogger,
} from '../ports/logger';

export const REDACTED_VALUE = '[REDACTED]';

const SENSITIVE_KEY_TOKENS = [
  'password',
  'passwordhash',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'token',
  'secret',
] as const;

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;

function isSensitiveKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  return SENSITIVE_KEY_TOKENS.some(
    (token) => normalized === token || normalized.includes(token)
  );
}

/** Replaces any `Bearer <token>` sequence in a string with `Bearer [REDACTED]`. */
export function scrubBearerTokens(text: string): string {
  return text.replace(BEARER_PATTERN, `Bearer ${REDACTED_VALUE}`);
}

function redactValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') {
    return scrubBearerTokens(value);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, seen));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = isSensitiveKey(k) ? REDACTED_VALUE : redactValue(v, seen);
  }
  return out;
}

/** Recursively redacts sensitive credentials and tokens from metadata objects. */
export function redactSensitiveMeta(
  meta: Record<string, unknown>
): Record<string, unknown> {
  return redactValue(meta, new WeakSet<object>()) as Record<string, unknown>;
}

export interface DebugLoggerDeps {
  isDev: boolean;
  clock: Clock;
  sink: (event: DebugEvent) => void;
}

/** Creates a dev-only structured DebugLogger that redacts sensitive fields before emitting. */
export function createDebugLogger(deps: DebugLoggerDeps): DebugLogger {
  const emit = (
    category: DebugCategory,
    level: DebugLevel,
    message: string,
    meta?: Record<string, unknown>
  ): void => {
    if (!deps.isDev) {
      return;
    }

    const event: DebugEvent = {
      timestamp: deps.clock.now(),
      category,
      level,
      message: scrubBearerTokens(message),
      ...(meta !== undefined ? { meta: redactSensitiveMeta(meta) } : {}),
    };
    deps.sink(event);
  };

  return {
    log: emit,
    debug(category, message, meta) {
      emit(category, 'debug', message, meta);
    },
    info(category, message, meta) {
      emit(category, 'info', message, meta);
    },
    warn(category, message, meta) {
      emit(category, 'warn', message, meta);
    },
    error(category, message, meta) {
      emit(category, 'error', message, meta);
    },
  };
}
