import { createDebugLogger } from '../../domain/debugLogger';
import { Clock } from '../../ports/clock';
import { DebugEvent, DebugLogger } from '../../ports/logger';

export class FakeDebugLogger implements DebugLogger {
  public readonly events: DebugEvent[] = [];
  private readonly inner: DebugLogger;

  constructor(clock: Clock, isDev: boolean = true) {
    this.inner = createDebugLogger({
      isDev,
      clock,
      sink: (event) => {
        this.events.push(event);
      },
    });
  }

  log: DebugLogger['log'] = (category, level, message, meta) => {
    this.inner.log(category, level, message, meta);
  };

  debug: DebugLogger['debug'] = (category, message, meta) => {
    this.inner.debug(category, message, meta);
  };

  info: DebugLogger['info'] = (category, message, meta) => {
    this.inner.info(category, message, meta);
  };

  warn: DebugLogger['warn'] = (category, message, meta) => {
    this.inner.warn(category, message, meta);
  };

  error: DebugLogger['error'] = (category, message, meta) => {
    this.inner.error(category, message, meta);
  };

  clear(): void {
    this.events.length = 0;
  }
}
