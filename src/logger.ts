export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export interface LogMeta {
  [key: string]: unknown;
}

export interface Logger {
  debug(message: string, meta?: LogMeta): void;
  info(message: string, meta?: LogMeta): void;
  warn(message: string, meta?: LogMeta): void;
  error(message: string, meta?: LogMeta): void;
}

export interface LoggerOptions {
  debug?: boolean;
  level?: LogLevel;
  logger?: Logger;
}

const LEVEL_PRIORITY: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

const NOOP_LOGGER: Logger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

export const noopLogger: Logger = NOOP_LOGGER;

export function createLogger(options: LoggerOptions = {}): Logger {
  if (options.logger) {
    return options.logger;
  }

  const level: LogLevel =
    options.level ?? (options.debug ? 'debug' : 'silent');

  if (level === 'silent') {
    return NOOP_LOGGER;
  }

  const threshold = LEVEL_PRIORITY[level];

  const emit = (
    lvl: Exclude<LogLevel, 'silent'>,
    message: string,
    meta?: LogMeta,
  ): void => {
    if (LEVEL_PRIORITY[lvl] < threshold) return;
    const ts = new Date().toISOString();
    const metaStr =
      meta && Object.keys(meta).length > 0
        ? ` ${JSON.stringify(meta, errorReplacer)}`
        : '';
    const line = `[${ts}] [scry] [${lvl}] ${message}${metaStr}`;
    if (lvl === 'error') {
      console.error(line);
    } else if (lvl === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  return {
    debug: (message, meta) => emit('debug', message, meta),
    info: (message, meta) => emit('info', message, meta),
    warn: (message, meta) => emit('warn', message, meta),
    error: (message, meta) => emit('error', message, meta),
  };
}

function errorReplacer(_key: string, value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }
  return value;
}
