import { PrismaClient, Prisma } from '@prisma/client';

const defaults: Record<string, Prisma.InputJsonValue> = {
  'commission.rate': 1000,
  'fee.guestBooking.kobo': 150000,
  'tax.vat.rate': 750,
  'tax.state.rate': 0,
  'tax.vatOnCommission': true,
  'fee.processing.rateBps': 150,
  'fee.processing.flat.kobo': 10000,
  'fee.processing.cap.kobo': 200000,
  'hold.minutes': 15,
  'booking.maxTotal.kobo': 2000000000,
  'support.refundLimit.kobo': 20000000,
  'feature.payAtHotel': false,
  'payout.delayDays': 3,
  'payment.passFeesToGuest': true,
  'price.displayMode': 'TAX_INCLUSIVE',
  'hotel.setupFee.kobo': 5000000,
  'plan.pro.monthly.kobo': 2000000,
  'featured.monthly.kobo': 4000000,
};

export async function seedSettings(prisma: PrismaClient): Promise<void> {
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }
}

if (process.argv[1]?.endsWith('/seed.ts')) {
  const prisma = new PrismaClient();
  seedSettings(prisma)
    .then(() => process.stdout.write('Default Settings seeded.\n'))
    .catch((error: unknown) => {
      process.stderr.write(`${String(error)}\n`);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
