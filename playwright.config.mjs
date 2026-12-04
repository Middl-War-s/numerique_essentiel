import { defineConfig, devices } from '@playwright/test';

// Utilise Microsoft Edge déjà installé (aucun navigateur à télécharger).
// SwiftShader fournit WebGL en mode headless.
const webgl = { channel: 'msedge', launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } };

export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  fullyParallel: true,
  workers: 2, // la 3D est rendue par le processeur (SwiftShader) : trop d'instances saturent la machine
  reporter: 'list',
  use: { baseURL: 'http://localhost:8123' },
  webServer: { command: 'node scripts/serve.mjs', env: { PORT: '8123' }, url: 'http://localhost:8123', reuseExistingServer: true },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Edge'], ...webgl } },
    { name: 'mobile', use: { ...devices['Pixel 7'], ...webgl, defaultBrowserType: 'chromium' } },
  ],
});
