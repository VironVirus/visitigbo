import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { expect, test } from 'vitest';

test('worker starts and exits cleanly on SIGTERM', async () => {
  const worker = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    const [chunk] = await once(worker.stdout, 'data');
    expect(String(chunk)).toContain('Worker ready');
    worker.kill('SIGTERM');
    const [code] = await once(worker, 'exit');
    expect(code).toBe(0);
  } finally {
    if (worker.exitCode === null) worker.kill('SIGKILL');
  }
});
