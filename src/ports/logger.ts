export type DebugCategory =
  | 'auth'
  | 'tasks'
  | 'permissions'
  | 'media'
  | 'location'
  | 'perf';

export type DebugLevel = 'debug' | 'info' | 'warn' | 'error';

export interface DebugEvent {
  timestamp: number;
  category: DebugCategory;
  level: DebugLevel;
  message: string;
  meta?: Record<string, unknown>;
}

export interface DebugLogger {
  log(
    category: DebugCategory,
    level: DebugLevel,
    message: string,
    meta?: Record<string, unknown>
  ): void;
  debug(category: DebugCategory, message: string, meta?: Record<string, unknown>): void;
  info(category: DebugCategory, message: string, meta?: Record<string, unknown>): void;
  warn(category: DebugCategory, message: string, meta?: Record<string, unknown>): void;
  error(category: DebugCategory, message: string, meta?: Record<string, unknown>): void;
}
