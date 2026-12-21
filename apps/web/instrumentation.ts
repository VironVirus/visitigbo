import { validateEnv } from '@travel-igbo/config/env';

export function register() {
  validateEnv(process.env);
}
