import type { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import type { AuthUserProfile } from '@/types/next-auth';

const getBackendBaseUrl = () =>
  (
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    'http://localhost:5000'
  )
    .trim()
    .replace(/\/+$/, '');

export const isGoogleOAuthConfigured = () =>
  Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID?.trim() || 'google-client-id-not-set',
      clientSecret:
        process.env.GOOGLE_CLIENT_SECRET?.trim() || 'google-client-secret-not-set',
      authorization: {
        params: {
          prompt: 'select_account',
        },
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret:
    process.env.NEXTAUTH_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    (process.env.NODE_ENV !== 'production'
      ? 'ourchess-dev-nextauth-secret-2026'
      : undefined),
  callbacks: {
    async jwt({ token, account, trigger, session }) {
      // Exchange Google's signed id_token for a verified backend MongoDB user + JWT
      if (account?.provider === 'google' && account.id_token) {
        const res = await fetch(`${getBackendBaseUrl()}/api/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: account.id_token }),
        });

        if (!res.ok) {
          throw new Error('Failed to verify Google login with backend');
        }

        const payload = (await res.json()) as {
          data?: { token?: string; user?: AuthUserProfile };
        };

        if (!payload?.data?.token || !payload?.data?.user) {
          throw new Error('Incomplete auth response from backend');
        }

        token.backendToken = payload.data.token;
        token.backendUser = payload.data.user;
      }

      // Allow handle updates or profile refreshes to sync into NextAuth cookie cleanly
      if (trigger === 'update' && session) {
        const nextSession = session as {
          backendToken?: string;
          backendUser?: AuthUserProfile;
        };
        if (nextSession.backendToken) {
          token.backendToken = nextSession.backendToken;
        }
        if (nextSession.backendUser) {
          token.backendUser = nextSession.backendUser;
        }
      }

      return token;
    },

    async session({ session, token }) {
      session.backendToken = token.backendToken;
      session.backendUser = token.backendUser;
      return session;
    },
  },
};
