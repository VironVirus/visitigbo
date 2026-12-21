import { expect, test } from 'vitest';
import { validateEnv } from './env';

const core = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://localhost/test',
  REDIS_URL: 'redis://localhost:6379',
  APP_BASE_URL: 'http://localhost:3000',
  AUTH_SECRET: 'a'.repeat(32),
};

test('requires core variables at startup', () => {
  expect(() => validateEnv({})).toThrow();
  expect(validateEnv(core).APP_NAME).toBe('Travel Igbo');
});

test('requires credentials for an enabled provider', () => {
  expect(() => validateEnv({ ...core, ENABLE_PAYSTACK: 'true' })).toThrow(
    'PAYSTACK_SECRET_KEY',
  );
  expect(
    validateEnv({
      ...core,
      ENABLE_PAYSTACK: 'true',
      PAYSTACK_SECRET_KEY: 'test-secret',
      PAYSTACK_PUBLIC_KEY: 'test-public',
    }).ENABLE_PAYSTACK,
  ).toBe('true');
});

test('production requires all provider credentials', () => {
  expect(() => validateEnv({ ...core, NODE_ENV: 'production' })).toThrow(
    'Missing provider environment variables',
  );
});
