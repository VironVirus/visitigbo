import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  travelIgboPrisma?: PrismaClient;
};

export const prisma = globalForPrisma.travelIgboPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production')
  globalForPrisma.travelIgboPrisma = prisma;
