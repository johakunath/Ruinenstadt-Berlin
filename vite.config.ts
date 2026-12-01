import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

// Short commit hash for the telemetry version (`3d-0.1.0+abc1234`), so runs of different builds can be told apart.
function build(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

// Relative base so the build works on GitHub Pages under /Ruinenstadt-Berlin/ and on any preview host.
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build()) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // `npm run coverage`: text table plus coverage/index.html. Render and UI are covered by the smoke test, not here.
    coverage: { provider: 'v8', include: ['src/**/*.ts'], exclude: ['src/**/*.test.ts', 'src/**/*.test-helpers.ts'], reporter: ['text-summary', 'html', 'json-summary'] },
  },
});
