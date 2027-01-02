import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { getDb } from '@/db';
import { account, session, user, verification } from '@/db/schema';
import { sendTransactionalEmail } from '@/shared';

function createAuthInstance() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;

  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      schema: {
        user,
        session,
        account,
        verification,
      },
    }),
    ...(secret ? { secret } : {}),
    ...(baseURL ? { baseURL } : {}),
    trustedOrigins: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      'http://localhost:3002',
      'http://127.0.0.1:3002',
      ...(baseURL ? [baseURL] : []),
      ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
      ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : []),
      ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
        : []),
    ],
    emailAndPassword: {
      enabled: true,
      async sendResetPassword({ user: targetUser, url }) {
        await sendTransactionalEmail({
          to: targetUser.email,
          subject: 'Reset your eShopier password',
          text: `Reset your eShopier password using this link: ${url}`,
          html: `<p>Click the link below to reset your <strong>eShopier</strong> password:</p><p><a href="${url}">${url}</a></p>`,
        });
      },
    },
    user: {
      additionalFields: {
        role: {
          type: 'string',
          defaultValue: 'CUSTOMER',
          input: false,
        },
        preferredLocale: {
          type: 'string',
          defaultValue: 'en',
        },
        preferredCurrency: {
          type: 'string',
          defaultValue: 'USD',
        },
      },
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 300,
      },
    },
    plugins: [nextCookies()],
  });
}

type AuthInstance = ReturnType<typeof createAuthInstance>;

let cachedAuth: AuthInstance | null = null;

/**
 * Lazy Better Auth singleton — safe at Next.js build time.
 */
export function getAuth(): AuthInstance {
  if (!cachedAuth) {
    cachedAuth = createAuthInstance();
  }
  return cachedAuth;
}
