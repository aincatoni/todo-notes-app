import { createDebugLogger } from '../domain/debugLogger';
import { DebugEvent, DebugLogger } from '../ports/logger';
import { systemClock } from './systemClock';

function consoleSink(event: DebugEvent): void {
  const prefix = `[${event.category}:${event.level}]`;
  const payload = event.meta ? [prefix, event.message, event.meta] : [prefix, event.message];

  switch (event.level) {
    case 'error':
      console.error(...payload);
      break;
    case 'warn':
      console.warn(...payload);
      break;
    case 'info':
      console.info(...payload);
      break;
    default:
      console.debug(...payload);
      break;
  }
}

export const devLogger: DebugLogger = createDebugLogger({
  isDev: typeof __DEV__ !== 'undefined' && __DEV__ === true,
  clock: systemClock,
  sink: consoleSink,
});
