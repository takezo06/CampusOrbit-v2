import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, 'migrations')),
          DEV_LOGIN: 'true',
          ADMIN_EMAILS: 'admin@up.edu.ph',
          GOOGLE_CLIENT_ID: 'test-client-id',
        },
      },
    })),
  ],
  test: { setupFiles: ['./test/setup.ts'] },
});
