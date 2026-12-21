import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs/config';
import { validateCoreEnv } from '@travel-igbo/config/env';

validateCoreEnv(process.env);

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default process.env.ENABLE_SENTRY === 'true'
  ? withSentryConfig(nextConfig, { silent: true })
  : nextConfig;
