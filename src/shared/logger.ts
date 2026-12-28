type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'password',
  'secret',
  'token',
  'apiKey',
  'api_key',
  'authorization',
  'cookie',
  'databaseUrl',
  'DATABASE_URL',
]);

function redact(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(redact);
  }

  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    const isSensitive =
      REDACTED_KEYS.has(key) ||
      lowerKey.includes('secret') ||
      lowerKey.includes('token') ||
      lowerKey.includes('password');
    output[key] = isSensitive ? '[REDACTED]' : redact(entry);
  }
  return output;
}

function writeLog(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>,
): void {
  const payload = {
    level,
    service: 'eshopier',
    message,
    timestamp: new Date().toISOString(),
    ...(context ? { context: redact(context) } : {}),
  };

  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) =>
    writeLog('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) =>
    writeLog('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) =>
    writeLog('error', message, context),
};
