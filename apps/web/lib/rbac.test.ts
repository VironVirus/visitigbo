import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, expect, test } from 'vitest';
import { requireHotelAccess, requireRole } from './rbac';

const prisma = new PrismaClient();

afterAll(() => prisma.$disconnect());

test('hotel A staff cannot access hotel B, including writes', async () => {
  const token = randomUUID();
  const city = await prisma.city.create({
    data: { state: 'ENUGU', name: token, slug: token, lat: 0, lng: 0 },
  });
  const user = await prisma.user.create({
    data: {
      name: 'Staff',
      email: `${token}@example.invalid`,
      role: 'HOTEL_USER',
    },
  });
  const hotelA = await prisma.hotel.create({
    data: {
      cityId: city.id,
      name: 'Hotel A',
      slug: `${token}-a`,
      description: 'Test',
      address: 'Test',
      lat: 0,
      lng: 0,
      phone: '000',
      email: 'a@example.invalid',
    },
  });
  const hotelB = await prisma.hotel.create({
    data: {
      cityId: city.id,
      name: 'Hotel B',
      slug: `${token}-b`,
      description: 'Test',
      address: 'Test',
      lat: 0,
      lng: 0,
      phone: '000',
      email: 'b@example.invalid',
    },
  });
  await prisma.hotelStaff.create({
    data: { userId: user.id, hotelId: hotelA.id, role: 'STAFF' },
  });

  try {
    const actor = { id: user.id, role: user.role };
    await expect(
      requireHotelAccess(prisma, actor, hotelA.id, ['STAFF']),
    ).resolves.toBeUndefined();
    await expect(
      requireHotelAccess(prisma, actor, hotelB.id, ['STAFF']),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      requireHotelAccess(prisma, actor, hotelB.id, ['STAFF']).then(() =>
        prisma.hotel.update({
          where: { id: hotelB.id },
          data: { name: 'Changed' },
        }),
      ),
    ).rejects.toThrow('FORBIDDEN');
    expect(
      (await prisma.hotel.findUniqueOrThrow({ where: { id: hotelB.id } })).name,
    ).toBe('Hotel B');
    expect(() => requireRole(actor, ['ADMIN'])).toThrow('FORBIDDEN');
  } finally {
    await prisma.hotelStaff.deleteMany({ where: { userId: user.id } });
    await prisma.hotel.delete({ where: { id: hotelA.id } });
    await prisma.hotel.delete({ where: { id: hotelB.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.city.delete({ where: { id: city.id } });
  }
});
