import { Writable } from 'node:stream';
import { expect, test } from 'vitest';
import { createLogger } from './logger';

test('structured logs include ids and omit unapproved fields', () => {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(String(chunk));
      callback();
    },
  });
  const logger = createLogger('web', stream);
  logger.info('booking.hold_created', {
    bookingId: 'booking-1',
    hotelId: 'hotel-1',
    requestId: 'request-1',
    password: 'never-log-me',
  } as Parameters<typeof logger.info>[1]);

  const entry = JSON.parse(lines[0]) as Record<string, unknown>;
  expect(entry).toMatchObject({
    service: 'web',
    msg: 'booking.hold_created',
    bookingId: 'booking-1',
    hotelId: 'hotel-1',
    requestId: 'request-1',
  });
  expect(lines[0]).not.toContain('never-log-me');
});
