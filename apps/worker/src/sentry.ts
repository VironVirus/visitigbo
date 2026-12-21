import * as Sentry from '@sentry/node';

export function initWorkerSentry(
  enabled: boolean,
  dsn?: string,
  transport?: NonNullable<Parameters<typeof Sentry.init>[0]>['transport'],
): boolean {
  if (!enabled || !dsn) return false;
  Sentry.init({
    dsn,
    transport,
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
  return true;
}
