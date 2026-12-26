type LogLevel = 'info' | 'warn' | 'error';

type ErrorReporter = (message: string, meta?: Record<string, unknown>) => void;
let reportError: ErrorReporter | null = null;

/** Lets error tracking hear about every logged error without each caller knowing it. */
export function onLoggedError(reporter: ErrorReporter): void {
  reportError = reporter;
}

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => {
    writeLog('error', message, meta);
    reportError?.(message, meta);
  },
};
