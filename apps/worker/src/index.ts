import { validateEnv } from '@travel-igbo/config/env';
import { createLogger } from '@travel-igbo/observability/logger';
import { initWorkerSentry } from './sentry';

const env = validateEnv(process.env);
initWorkerSentry(env.ENABLE_SENTRY === 'true', env.SENTRY_DSN);

const logger = createLogger('worker');
logger.info('Worker ready. Queue jobs begin in later tickets.');

const keepAlive = setInterval(() => undefined, 60_000);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    clearInterval(keepAlive);
    process.exitCode = 0;
  });
}
