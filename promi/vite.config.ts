import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// L'import d'un état est un geste d'outil (Tom, 13 déc. 2026) : seule une construction `IMPORTER=1` (npm run ios:importer) porte l'export
// embarqué ; elle est refusée sans lui. Une construction ordinaire n'importe rien. Le bac à sable (`BAC=1`) part d'un tout premier lancement (lot 9).
const BAC = process.env['BAC'] === '1';
const IMPORTER = process.env['IMPORTER'] === '1' && !BAC;
if (IMPORTER && !existsSync('src/donnees/etat-embarque.json'))
  throw new Error('construction qui importe : src/donnees/etat-embarque.json manque (npm run embarquer)');

// R3 : la version construite (le commit, « + » si l'arbre de travail est modifié), que l'app écrit au démarrage (`promi_version`) — sur
// l'iPhone elle se relit dans son stockage, recopié sur le Mac (`outils/version-iphone.sh`) : la version installée se VÉRIFIE
const lire = (c: string): string => {
  try {
    return execSync(c, { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};
const VERSION =
  (lire('git rev-parse --short HEAD') || 'inconnu') +
  (lire('git status --porcelain -- src') ? '+' : '') +
  (BAC ? ' bac' : '') +
  (IMPORTER ? ' importe' : '');

export default defineConfig({
  base: './',
  define: {
    __PROMI_VERSION__: JSON.stringify(VERSION),
    __PROMI_BAC__: JSON.stringify(BAC),
    __PROMI_IMPORTER__: JSON.stringify(IMPORTER),
  },
  build: { target: 'safari16', outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 4000 },
  server: { host: '0.0.0.0', port: 5179, strictPort: true },
  preview: { host: '127.0.0.1', port: 5180, strictPort: true },
});
