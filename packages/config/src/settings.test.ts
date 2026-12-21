import { expect, test } from 'vitest';
import { loadSettings } from './settings';

test('rejects missing or malformed business settings', async () => {
  await expect(
    loadSettings({ setting: { findMany: async () => [] } }),
  ).rejects.toThrow();
  await expect(
    loadSettings({
      setting: {
        findMany: async () => [{ key: 'commission.rate', value: 0.1 }],
      },
    }),
  ).rejects.toThrow();
});
