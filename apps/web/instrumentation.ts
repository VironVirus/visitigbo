import { validateEnv } from '@travel-igbo/config/env';
import * as Sentry from '@sentry/nextjs';

export async function register() {
  const env = validateEnv(process.env);
  if (env.ENABLE_SENTRY === 'true' && process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }
}

export const onRequestError = Sentry.captureRequestError;
