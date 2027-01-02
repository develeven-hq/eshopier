const LOCAL_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'host.docker.internal',
  'eshopier-postgres',
  'eshopier_postgres',
]);

const WEAK_SSL_MODES = new Set(['require', 'prefer', 'verify-ca']);

export function isLocalPostgresUrl(databaseUrl: string): boolean {
  try {
    const parsed = new URL(databaseUrl);
    if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return true;
    }
    return parsed.searchParams.get('sslmode') === 'disable';
  } catch {
    return databaseUrl.includes('sslmode=disable');
  }
}

export function normalizePostgresUrl(databaseUrl: string): string {
  try {
    const parsed = new URL(databaseUrl);
    if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return databaseUrl;
    }
    if (parsed.searchParams.get('uselibpqcompat') === 'true') {
      return databaseUrl;
    }
    const sslMode = parsed.searchParams.get('sslmode');
    if (sslMode && WEAK_SSL_MODES.has(sslMode.toLowerCase())) {
      parsed.searchParams.set('sslmode', 'verify-full');
      return parsed.toString();
    }
    return databaseUrl;
  } catch {
    return databaseUrl;
  }
}

export function needsImplicitSsl(databaseUrl: string): boolean {
  return !isLocalPostgresUrl(databaseUrl) && !databaseUrl.includes('sslmode=');
}
