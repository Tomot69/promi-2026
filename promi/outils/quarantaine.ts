/**
 * LA QUARANTAINE DÉCLARÉE (C-391 amendé, chef de chantier, 18 déc. 2026) — les tests marqués `@dette` tournent dans une part non bloquante de la
 * CI, sans rejeu. Chacun est inscrit dans `tests/rendu/quarantaine.json` : son numéro au registre, sa cause, sa date. PLAFOND : 15 tests (au-delà,
 * on s'arrête et on le dit : « une quarantaine qui enfle n'est plus une quarantaine »). Un test en quarantaine reste un défaut à réparer.
 *   node outils/quarantaine.ts            vérifie (inscription, plafond) ; échoue sinon
 *   node outils/quarantaine.ts --resume   le tableau, pour le résumé de la passe
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ICI = import.meta.dirname;
const PLAFOND = 15;
type Entree = { numero: string; test: string; cause: string; date: string };
const inscrits = JSON.parse(readFileSync(join(ICI, '..', 'tests', 'rendu', 'quarantaine.json'), 'utf8')) as Entree[];
const liste = execFileSync('npx', ['playwright', 'test', '--list', '--grep', '@dette'], {
  cwd: join(ICI, '..'),
  encoding: 'utf8',
})
  .split('\n')
  .filter((l) => /\.spec\.ts:\d+:\d+ ›/.test(l));
const fautes: string[] = [];
const lignes: string[] = [];
for (const l of liste) {
  const titre = l.slice(l.lastIndexOf('›') + 1).trim();
  const e = inscrits.find((x) => titre.includes(x.test));
  if (!e) fautes.push(`en quarantaine sans inscription : ${titre}`);
  else lignes.push(`| ${e.numero} | ${titre.replace(/\|/g, '/')} | ${e.cause} | ${e.date} |`);
}
for (const e of inscrits) {
  if (!/^C-\d+$/.test(e.numero) || !e.cause || !/^\d{4}-\d{2}-\d{2}$/.test(e.date))
    fautes.push(`inscription incomplète : ${e.test}`);
  if (!liste.some((l) => l.includes(e.test))) fautes.push(`inscrite mais plus en quarantaine (la retirer) : ${e.test}`);
}
if (liste.length > PLAFOND)
  fautes.push(
    `${String(liste.length)} tests en quarantaine : au-delà du plafond de ${String(PLAFOND)} — s'arrêter et le dire`,
  );
if (process.argv.includes('--resume')) {
  console.log(
    `### La quarantaine — ${String(liste.length)} test(s) sur ${String(PLAFOND)} au plus (non bloquants, sans rejeu)\n`,
  );
  console.log('| N° | Test | Cause | Date |\n|---|---|---|---|');
  for (const l of lignes) console.log(l);
}
for (const f of fautes) console.error(`FAUTE  ${f}`);
if (!process.argv.includes('--resume'))
  console.log(`quarantaine : ${String(liste.length)}/${String(PLAFOND)} · ${String(fautes.length)} faute(s)`);
process.exit(fautes.length ? 1 : 0);
