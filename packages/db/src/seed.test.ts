import { PrismaClient } from '@prisma/client';
import { afterAll, expect, test } from 'vitest';
import { loadSettings } from '@travel-igbo/config/settings';
import { seedSettings } from './seed';

const prisma = new PrismaClient();

afterAll(() => prisma.$disconnect());

test('seeding Settings twice preserves an existing business-rule change', async () => {
  await seedSettings(prisma);
  expect((await loadSettings(prisma))['fee.guestBooking.kobo']).toBe(150000);
  const initial = await prisma.setting.findUniqueOrThrow({
    where: { key: 'commission.rate' },
  });
  expect(initial.value).toBe(1000);

  await prisma.setting.update({
    where: { key: 'commission.rate' },
    data: { value: 900 },
  });
  try {
    await seedSettings(prisma);
    const current = await prisma.setting.findUniqueOrThrow({
      where: { key: 'commission.rate' },
    });
    expect(current.value).toBe(900);
    expect(await prisma.setting.count()).toBeGreaterThanOrEqual(18);
  } finally {
    await prisma.setting.update({
      where: { key: 'commission.rate' },
      data: { value: initial.value ?? 1000 },
    });
  }
});
