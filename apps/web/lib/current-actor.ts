import { auth } from '../auth';
import { prisma } from './prisma';
import type { Actor } from './rbac';

export async function currentActor(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true },
  });
  return user;
}
