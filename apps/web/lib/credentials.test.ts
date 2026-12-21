import { randomUUID } from 'node:crypto';
import { hash } from 'argon2';
import { expect, test } from 'vitest';
import { authorizeCredentials } from './credentials';
import { prisma } from './prisma';

test('credentials sign-in verifies the stored Argon2 hash', async () => {
  const email = `${randomUUID()}@example.invalid`;
  const user = await prisma.user.create({
    data: {
      name: 'Test Staff',
      email,
      role: 'HOTEL_USER',
      passwordHash: await hash('correct-password'),
    },
  });
  try {
    expect(
      await authorizeCredentials({ email, password: 'wrong-password' }),
    ).toBeNull();
    expect(
      await authorizeCredentials({ email, password: 'correct-password' }),
    ).toEqual({
      id: user.id,
      name: 'Test Staff',
      email,
    });
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
});
