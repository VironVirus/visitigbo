import * as Sentry from '@sentry/node';
import { expect, test } from 'vitest';
import { initWorkerSentry } from './sentry';

test('Sentry sends a sanitised event through a mock transport', async () => {
  const envelopes: unknown[] = [];
  const enabled = initWorkerSentry(
    true,
    'https://public@example.com/1',
    () => ({
      send: async (envelope: unknown) => {
        envelopes.push(envelope);
        return { statusCode: 200 };
      },
      flush: async () => true,
    }),
  );

  try {
    expect(enabled).toBe(true);
    Sentry.captureMessage('private data must be removed');
    expect(await Sentry.flush(2_000)).toBe(true);
    expect(envelopes.length).toBeGreaterThan(0);
    expect(JSON.stringify(envelopes)).not.toContain(
      'private data must be removed',
    );
  } finally {
    await Sentry.close(2_000);
  }
});

test('Sentry stays disabled without a DSN', () => {
  expect(initWorkerSentry(false)).toBe(false);
});
