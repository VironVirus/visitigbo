import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, expect, test } from 'vitest';

const prisma = new PrismaClient();

afterAll(() => prisma.$disconnect());

test('Postgres rejects negative and oversold inventory', async () => {
  const slug = `constraint-${randomUUID()}`;
  const city = await prisma.city.create({
    data: { state: 'ENUGU', name: slug, slug, lat: 0, lng: 0 },
  });
  const hotel = await prisma.hotel.create({
    data: {
      cityId: city.id,
      name: slug,
      slug,
      description: 'Test hotel',
      address: 'Test address',
      lat: 0,
      lng: 0,
      phone: '000',
      email: 'test@example.invalid',
    },
  });
  const room = await prisma.roomType.create({
    data: { hotelId: hotel.id, name: 'Test room', maxAdults: 2, totalUnits: 1 },
  });

  try {
    for (const counts of [
      { unitsTotal: 1, unitsHeld: -1 },
      { unitsTotal: 1, unitsHeld: 2 },
    ]) {
      await expect(
        prisma.inventoryDay.create({
          data: {
            roomTypeId: room.id,
            date: new Date('2027-01-01T00:00:00.000Z'),
            ...counts,
          },
        }),
      ).rejects.toThrow();
    }
  } finally {
    await prisma.roomType.delete({ where: { id: room.id } });
    await prisma.hotel.delete({ where: { id: hotel.id } });
    await prisma.city.delete({ where: { id: city.id } });
  }
});
