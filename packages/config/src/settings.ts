import { z } from 'zod';

const kobo = z.number().int().nonnegative();
const bps = z.number().int().min(0).max(10_000);

export const settingsSchema = z.object({
  'commission.rate': bps,
  'fee.guestBooking.kobo': kobo,
  'tax.vat.rate': bps,
  'tax.state.rate': bps,
  'tax.vatOnCommission': z.boolean(),
  'fee.processing.rateBps': bps,
  'fee.processing.flat.kobo': kobo,
  'fee.processing.cap.kobo': kobo,
  'hold.minutes': z.number().int().positive(),
  'booking.maxTotal.kobo': kobo,
  'support.refundLimit.kobo': kobo,
  'feature.payAtHotel': z.boolean(),
  'payout.delayDays': z.number().int().nonnegative(),
  'payment.passFeesToGuest': z.boolean(),
  'price.displayMode': z.enum(['TAX_INCLUSIVE']),
  'hotel.setupFee.kobo': kobo,
  'plan.pro.monthly.kobo': kobo,
  'featured.monthly.kobo': kobo,
  'fx.ngnPerUsd.kobo': kobo.optional(),
  'fx.ngnPerGbp.kobo': kobo.optional(),
});

export type Settings = z.infer<typeof settingsSchema>;

export interface SettingReader {
  setting: {
    findMany(): Promise<{ key: string; value: unknown }[]>;
  };
}

export async function loadSettings(reader: SettingReader): Promise<Settings> {
  const rows = await reader.setting.findMany();
  return settingsSchema.parse(
    Object.fromEntries(rows.map(({ key, value }) => [key, value])),
  );
}
