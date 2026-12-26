import { createDb, ensureUserWallet } from '@aigameskills/db';
import * as schema from '@aigameskills/db/schema';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sendMail } from '../email.ts';
import type { WorkerRuntimeBindings } from '../env-config.ts';

export function createBetterAuth(env: WorkerRuntimeBindings, requestOrigin: string) {
  const db = createDb(env.DB);
  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    socialProviders.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }

  return betterAuth({
    baseURL: env.SITE_URL && !requestOrigin.includes('localhost') ? env.SITE_URL : requestOrigin,
    secret: env.BETTER_AUTH_SECRET ?? 'dev-fallback-secret-only-for-localhost-preview-32ch',
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    emailVerification: {
      async sendVerificationEmail({ user, url }) {
        await sendMail(env.EMAIL, {
          to: user.email,
          subject: '验证邮箱 / Verify email',
          lines: [
            '请点击以下链接验证你的 AI Game Skills 邮箱。',
            'Follow the link to verify your AI Game Skills email.',
          ],
          url,
          action: '验证邮箱 / Verify email',
        });
      },
    },
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
    },
    socialProviders,
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await ensureUserWallet(env.DB, user.id);
          },
        },
      },
    },
  });
}

export async function getSessionUser(
  request: Request,
  env: WorkerRuntimeBindings,
): Promise<{
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
} | null> {
  try {
    const auth = createBetterAuth(env, new URL(request.url).origin);
    const session = await auth.api.getSession({ headers: request.headers });
    return session?.user ?? null;
  } catch {
    return null;
  }
}
