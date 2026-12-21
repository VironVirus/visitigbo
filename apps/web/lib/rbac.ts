import type { HotelRole, Role } from '@prisma/client';

export class AccessError extends Error {
  constructor(public readonly code: 'UNAUTHENTICATED' | 'FORBIDDEN') {
    super(code);
  }
}

export interface Actor {
  id: string;
  role: Role;
}

export function requireRole(
  actor: Actor | null,
  allowed: readonly Role[],
): Actor {
  if (!actor) throw new AccessError('UNAUTHENTICATED');
  if (!allowed.includes(actor.role)) throw new AccessError('FORBIDDEN');
  return actor;
}

export interface HotelAccessReader {
  hotelStaff: {
    findFirst(args: {
      where: { hotelId: string; userId: string; role: { in: HotelRole[] } };
      select: { id: true };
    }): Promise<{ id: string } | null>;
  };
}

export async function requireHotelAccess(
  reader: HotelAccessReader,
  actor: Actor | null,
  hotelId: string,
  allowedHotelRoles: HotelRole[],
  allowedPlatformRoles: Role[] = ['ADMIN'],
): Promise<void> {
  if (!actor) throw new AccessError('UNAUTHENTICATED');
  if (allowedPlatformRoles.includes(actor.role)) return;
  if (actor.role !== 'HOTEL_USER') throw new AccessError('FORBIDDEN');

  const membership = await reader.hotelStaff.findFirst({
    where: { hotelId, userId: actor.id, role: { in: allowedHotelRoles } },
    select: { id: true },
  });
  if (!membership) throw new AccessError('FORBIDDEN');
}
