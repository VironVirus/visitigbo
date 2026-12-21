import { z } from 'zod';

const optionalText = z.string().optional();

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  REDIS_URL: z.string().startsWith('redis://'),
  APP_BASE_URL: z.url(),
  APP_NAME: z.string().min(1).default('Travel Igbo'),
  AUTH_SECRET: z.string().min(32),
  ENABLE_PAYSTACK: z.enum(['true', 'false']).default('false'),
  ENABLE_GOOGLE: z.enum(['true', 'false']).default('false'),
  ENABLE_R2: z.enum(['true', 'false']).default('false'),
  ENABLE_EMAIL: z.enum(['true', 'false']).default('false'),
  ENABLE_SMS: z.enum(['true', 'false']).default('false'),
  ENABLE_WHATSAPP: z.enum(['true', 'false']).default('false'),
  ENABLE_SENTRY: z.enum(['true', 'false']).default('false'),
  PAYSTACK_SECRET_KEY: optionalText,
  PAYSTACK_PUBLIC_KEY: optionalText,
  FLUTTERWAVE_SECRET_KEY: optionalText,
  GOOGLE_MAPS_BROWSER_KEY: optionalText,
  GOOGLE_MAPS_SERVER_KEY: optionalText,
  GOOGLE_HOTELS_CREDENTIALS: optionalText,
  GOOGLE_HOTELS_PARTNER_ID: optionalText,
  R2_ACCOUNT_ID: optionalText,
  R2_ACCESS_KEY_ID: optionalText,
  R2_SECRET_ACCESS_KEY: optionalText,
  R2_BUCKET: optionalText,
  R2_PUBLIC_URL: optionalText,
  EMAIL_API_KEY: optionalText,
  SMS_API_KEY: optionalText,
  WHATSAPP_TOKEN: optionalText,
  WHATSAPP_PHONE_ID: optionalText,
  BANK_ACCOUNT_ENCRYPTION_KEY: optionalText,
  SENTRY_DSN: optionalText,
});

type Env = z.infer<typeof schema>;
type ProviderFlag = keyof Pick<
  Env,
  | 'ENABLE_PAYSTACK'
  | 'ENABLE_GOOGLE'
  | 'ENABLE_R2'
  | 'ENABLE_EMAIL'
  | 'ENABLE_SMS'
  | 'ENABLE_WHATSAPP'
  | 'ENABLE_SENTRY'
>;

const providerVariables: Record<ProviderFlag, (keyof Env)[]> = {
  ENABLE_PAYSTACK: ['PAYSTACK_SECRET_KEY', 'PAYSTACK_PUBLIC_KEY'],
  ENABLE_GOOGLE: [
    'GOOGLE_MAPS_BROWSER_KEY',
    'GOOGLE_MAPS_SERVER_KEY',
    'GOOGLE_HOTELS_CREDENTIALS',
    'GOOGLE_HOTELS_PARTNER_ID',
  ],
  ENABLE_R2: [
    'R2_ACCOUNT_ID',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET',
    'R2_PUBLIC_URL',
  ],
  ENABLE_EMAIL: ['EMAIL_API_KEY'],
  ENABLE_SMS: ['SMS_API_KEY'],
  ENABLE_WHATSAPP: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID'],
  ENABLE_SENTRY: ['SENTRY_DSN'],
};

export function validateCoreEnv(input: NodeJS.ProcessEnv): Env {
  return schema.parse(input);
}

export function validateEnv(input: NodeJS.ProcessEnv): Env {
  const env = validateCoreEnv(input);
  const missing: string[] = [];
  for (const [flag, keys] of Object.entries(providerVariables) as [
    ProviderFlag,
    (keyof Env)[],
  ][]) {
    if (env.NODE_ENV !== 'production' && env[flag] !== 'true') continue;
    for (const key of keys) if (!env[key]) missing.push(key);
  }
  if (env.NODE_ENV === 'production' && !env.BANK_ACCOUNT_ENCRYPTION_KEY) {
    missing.push('BANK_ACCOUNT_ENCRYPTION_KEY');
  }
  if (missing.length)
    throw new Error(
      `Missing provider environment variables: ${missing.join(', ')}`,
    );
  return env;
}
