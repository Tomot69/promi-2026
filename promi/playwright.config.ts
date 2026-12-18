import { defineConfig, devices } from '@playwright/test';
import { FICHIERS_LINUX } from './outils/parts-linux.ts';

/**
 * Les tests de rendu : la vraie app (construite, `vite preview`, port 5180) comparée au prototype (la racine du dépôt, servie telle
 * quelle, port 8753), dans le MÊME navigateur : WebKit, celui de l'iPhone.
 */
export default defineConfig({
  testDir: 'tests/rendu',
  // la CI séparée (18 déc. 2026) : sur macOS (PROMI_PART=mac), les fichiers sans image sont ignorés — ils tournent sous Linux (outils/parts-linux.ts)
  ...(process.env['PROMI_PART'] === 'mac' ? { testIgnore: FICHIERS_LINUX.map((f) => `**/${f}`) } : {}),
  outputDir: 'test-results',
  timeout: 15 * 60 * 1000,
  fullyParallel: true,
  workers: process.env['CI'] ? 2 : 4,
  // C-227 §3 (CLAUDE.md) : « un juge rouge se rejoue UNE fois » — sur l'intégration continue, un test rouge est rejoué une fois ; repassé
  // vert, le rapport le marque « flaky » (rien n'est caché). Les sondes, elles, se jouent sans rejeu (`outils/sondes.ts` : --retries=0).
  // ⚑ Tom, 13 déc. 2026 (C-378) : « aucun rejeu automatique ne masque un rouge » — le rejeu reste (il dit si le rouge revient), mais un test
  // rouge puis vert fait échouer la passe (`failOnFlakyTests`) : une CI verte n'a aucun test instable
  retries: process.env['CI'] ? 1 : 0,
  failOnFlakyTests: !!process.env['CI'],
  reporter: [['list']],
  use: { ...devices['Desktop Safari'], browserName: 'webkit' },
  webServer: [
    { command: 'npx vite preview --port 5180 --strictPort', url: 'http://127.0.0.1:5180/', reuseExistingServer: true },
    {
      command: 'python3 -m http.server 8753 --bind 127.0.0.1 --directory ..',
      url: 'http://127.0.0.1:8753/app.html',
      reuseExistingServer: true,
    },
  ],
});
