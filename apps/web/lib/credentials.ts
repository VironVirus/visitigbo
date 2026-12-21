import { verify } from 'argon2';
import { z } from 'zod';
import { prisma } from './prisma';

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export async function authorizeCredentials(input: unknown) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return null;

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (!user?.passwordHash) return null;

  const valid = await verify(user.passwordHash, parsed.data.password);
  if (!valid) return null;

  return { id: user.id, name: user.name, email: user.email };
}
