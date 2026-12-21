import * as Sentry from '@sentry/nextjs';
import { validateEnv } from '@travel-igbo/config/env';

const env = validateEnv(process.env);

if (env.ENABLE_SENTRY === 'true' && env.SENTRY_DSN) {
  Sentry.init({
    dsn: env.SENTRY_DSN,
    beforeSend(event) {
      return {
        type: event.type,
        event_id: event.event_id,
        level: event.level,
        timestamp: event.timestamp,
        exception: event.exception && {
          values: event.exception.values?.map((value) => ({
            type: value.type,
            value: 'Application error',
            stacktrace: value.stacktrace && {
              frames: value.stacktrace.frames?.map((frame) => ({
                filename: frame.filename,
                function: frame.function,
                lineno: frame.lineno,
                colno: frame.colno,
                in_app: frame.in_app,
              })),
            },
          })),
        },
        message: event.message ? 'Application event' : undefined,
      };
    },
  });
}
