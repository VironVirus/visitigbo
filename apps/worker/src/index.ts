import { validateEnv } from '@travel-igbo/config/env';

validateEnv(process.env);

process.stdout.write('Worker ready. Queue jobs begin in later tickets.\n');

const keepAlive = setInterval(() => undefined, 60_000);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    clearInterval(keepAlive);
    process.exitCode = 0;
  });
}
