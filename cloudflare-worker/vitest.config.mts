import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      // Tests never reach the real AI.
      remoteBindings: false,
      wrangler: { configPath: './wrangler.toml' },
      miniflare: {
        bindings: {
          MODERATOR_EMAIL: 'moderator@example.com',
          ADMIN_TOKEN: 'test-moderator-token-0123456789',
          SPACES_ENABLED: 'true',
          REALTIMEKIT_ACCOUNT_ID: 'account',
          REALTIMEKIT_APP_ID: 'app',
          REALTIMEKIT_API_TOKEN: 'token',
          REALTIMEKIT_AUDIO_PRESET: 'audio',
        },
      },
    }),
  ],
});
