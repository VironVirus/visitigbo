import type { NextConfig } from 'next';
import { validateCoreEnv } from '@travel-igbo/config/env';

validateCoreEnv(process.env);

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
