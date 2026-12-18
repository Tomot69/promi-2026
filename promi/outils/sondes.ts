/**
 * LES SONDES (C-326, Tom, 20 nov. 2026 : « chaque test rougit sur une sonde ») — un test qui ne prend pas la version fautive ne vaut rien
 * (CLAUDE.md §7). Chaque sonde est inscrite dans `tests/rendu/sondes/<fichier>.json` : `[{ "nom", "test", "defaut" }]` — le nom que le test
 * lit (`sonde('nom')`, tests/rendu/aides.ts), le titre exact du test, et le défaut qu'elle pose, en une phrase. Cet outil rejoue chaque test
 * avec sa sonde (`PROMI_SONDE=nom`) et exige qu'il ROUGISSE ; il vérifie aussi que chaque `sonde('…')` des tests est inscrite, et
 * l'inverse. Une sonde que son test ne prend pas : l'outil échoue, et le test est mort.
 * Une sonde est prise au PREMIER test qui rougit (`--max-failures=1`) : une sonde qui vise une famille de tests (les huit identités de la
 * page +) ne les rejoue pas tous en échec — `pp-identite-decale` a pris 41 min ainsi et fait dépasser l'heure à sa part (CI du 23 nov.).
 *   node outils/sondes.ts                 toutes les sondes (l'app construite, `vite preview` sur 5180)
 *   node outils/sondes.ts <nom> [<nom>…]  celles-là seulement
 *   node outils/sondes.ts --part=2/4      la deuxième des quatre parts (l'intégration continue) ; `--plan` : la répartition seule
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const ICI = import.meta.dirname;
const DOSSIER = join(ICI, '..', 'tests', 'rendu');
type Sonde = { nom: string; test: string; defaut: string; fichier: string };

const sondes: Sonde[] = [];
for (const f of readdirSync(join(DOSSIER, 'sondes')).filter((x) => x.endsWith('.json'))) {
  const fichier = f.replace(/\.json$/, '.spec.ts');
  for (const s of JSON.parse(readFileSync(join(DOSSIER, 'sondes', f), 'utf8')) as Omit<Sonde, 'fichier'>[])
    sondes.push({ ...s, fichier });
}

// chaque sonde lue par un test est inscrite, et chaque sonde inscrite est lue par le test qu'elle nomme
const lues = new Map<string, string>();
for (const f of readdirSync(DOSSIER).filter((x) => x.endsWith('.spec.ts')))
  for (const m of readFileSync(join(DOSSIER, f), 'utf8').matchAll(/\bsonde\(\s*'([^']+)'\s*\)/g)) lues.set(m[1]!, f);
const fautes: string[] = [];
const noms = new Set<string>();
for (const s of sondes) {
  if (noms.has(s.nom)) fautes.push(`sonde inscrite deux fois : ${s.nom}`);
  noms.add(s.nom);
  if (lues.get(s.nom) !== s.fichier) fautes.push(`sonde inscrite mais lue par aucun test de ${s.fichier} : ${s.nom}`);
  if (!readFileSync(join(DOSSIER, s.fichier), 'utf8').includes(s.test.slice(0, 40)))
    fautes.push(`le test de la sonde ${s.nom} n'est pas dans ${s.fichier} : « ${s.test} »`);
}
for (const [n, f] of lues) if (!noms.has(n)) fautes.push(`sonde lue par ${f} mais pas inscrite : ${n}`);

// `--part=i/n` : la i-ième des n parts (l'intégration continue les passe en parallèle) ; les noms donnés : celles-là seulement.
// Les parts s'équilibrent sur la DURÉE de chaque sonde (`sondes-durees.json`, la plus longue relevée sur les CI ; 120 s pour une sonde
// neuve) : la plus longue d'abord, dans la part la moins chargée. Au tour par tour, une part tombait sur 70 min de sondes pendant qu'une
// autre en avait 25 — la dixième coupée à 60 min (CI du 13 déc.). Une part se lit en entier : une tranche coupée n'est pas verte.
const part = /^--part=(\d+)\/(\d+)$/.exec(process.argv.find((a) => a.startsWith('--part=')) ?? '');
const seules = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const durees = JSON.parse(readFileSync(join(ICI, 'sondes-durees.json'), 'utf8')) as Record<string, number>;
// (18 déc. 2026, C-414 : une sonde comprend le démarrage du serveur et du navigateur, 10 à 20 s sous Linux — aucune durée prévue sous 20 s ;
// la borne de Tom, 3 × la durée prévue, ne change pas)
const duree = (s: Sonde): number => Math.max(20, durees[s.nom] ?? 120);
const dans = new Map<string, number>();
if (part) {
  const charge = Array<number>(+part[2]!).fill(0);
  for (const s of [...sondes].sort((a, b) => duree(b) - duree(a) || (a.nom < b.nom ? -1 : 1))) {
    const i = charge.indexOf(Math.min(...charge));
    charge[i]! += duree(s);
    dans.set(s.nom, i);
  }
}
const choix = (seules.length ? sondes.filter((s) => seules.includes(s.nom)) : sondes).filter(
  (s) => !part || dans.get(s.nom) === +part[1]! - 1,
);
if (part)
  console.log(
    `part ${part[1]!}/${part[2]!} : ${String(choix.length)} sondes, ${(choix.reduce((t, s) => t + duree(s), 0) / 60).toFixed(1)} min prévues`,
  );
if (process.argv.includes('--plan')) process.exit(0); // `--plan` : la répartition seule, sans rien rejouer
const echappe = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const lignes: string[] = [];
let ratees = 0;
// LA BORNE (Tom, 17 déc. 2026 ; ARCHITECTURE.md g sexies) : une sonde a 3 × sa durée prévue, 15 min au plus ; au-delà, tout son groupe de
// processus est arrêté (npx, Playwright, ses navigateurs — `detached` : la sonde est seule dans son groupe), et la porte échoue en la nommant.
// Sans elle, `app-erreur` a tenu une part 582 min (la porte du 16 déc.).
// (`PROMI_BORNE_MAX_S` : la sonde de la borne elle-même, qui la rabat à quelques secondes pour la voir mordre)
const BORNE_MAX_S = Number(process.env['PROMI_BORNE_MAX_S'] ?? 900);
const borne = (s: Sonde): number => Math.min(3 * duree(s), BORNE_MAX_S);
function rejoue(s: Sonde): Promise<{ status: number | null; sortie: string; horsTemps: boolean }> {
  return new Promise((fin) => {
    const c = spawn(
      'npx',
      [
        'playwright',
        'test',
        s.fichier,
        '-g',
        echappe(s.test),
        '--workers=1',
        '--retries=0',
        '--max-failures=1',
        '--reporter=line',
      ],
      { cwd: join(ICI, '..'), env: { ...process.env, PROMI_SONDE: s.nom }, detached: true },
    );
    let sortie = '';
    let horsTemps = false;
    c.stdout.on('data', (d: Buffer) => (sortie += d.toString()));
    c.stderr.on('data', (d: Buffer) => (sortie += d.toString()));
    const groupe = (sig: NodeJS.Signals): void => {
      try {
        if (c.pid) process.kill(-c.pid, sig);
      } catch {
        /* le groupe est déjà parti */
      }
    };
    const t1 = setTimeout(
      () => {
        // d'abord SIGINT : Playwright range lui-même ses serveurs (`webServer`, dans leurs propres groupes) ; 10 s plus tard, ce qui reste du
        // groupe est tué (un premier essai à SIGTERM laissait vite preview et http.server orphelins)
        horsTemps = true;
        groupe('SIGINT');
        setTimeout(() => {
          groupe('SIGKILL');
        }, 10000).unref();
      },
      borne(s) * 1000,
    );
    c.on('close', (status) => {
      clearTimeout(t1);
      groupe('SIGKILL'); // ce qui resterait du groupe (un navigateur orphelin) part avec lui
      fin({ status, sortie, horsTemps });
    });
  });
}
for (const s of choix) {
  const t0 = Date.now();
  const r = await rejoue(s);
  const aucun = /No tests found|0 passed/.test(r.sortie) && !/failed/.test(r.sortie);
  // une sonde n'est PRISE que si son test a tourné et rougi (« 1 failed ») : sur la CI du 18 déc. (19474fe), après cinq HORS-TEMPS, toutes
  // les sondes de la part 3 étaient « prises » en 5 s au lieu de 48 à 67 — leur test n'avait pas tourné. Une sortie sans test rougi est NON
  // JUGÉE, et ses dernières lignes sont écrites (la cause se lit dans le journal)
  const rougi = /\b\d+ failed\b/.test(r.sortie);
  const nonJugee = !r.horsTemps && r.status !== 0 && !aucun && !rougi;
  const prise = !r.horsTemps && r.status !== 0 && !aucun && rougi;
  if (!prise) ratees++;
  const etat = r.horsTemps ? 'HORS-TEMPS' : nonJugee ? 'NON JUGÉE' : prise ? 'PRISE ' : 'RATÉE ';
  if (nonJugee) console.log(r.sortie.trim().split('\n').slice(-12).join('\n'));
  const borneTxt = r.horsTemps
    ? `  (arrêtée à ${String(borne(s))} s : 3 × ${String(duree(s))} s prévues, 15 min au plus)`
    : '';
  lignes.push(
    `${etat} ${s.nom.padEnd(28)} ${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s.fichier} › ${s.test}${aucun ? '  (aucun test trouvé)' : ''}${borneTxt}`,
  );
  console.log(lignes.at(-1));
}
for (const f of fautes) console.log(`FAUTE  ${f}`);
console.log(
  `\n${String(choix.length - ratees)}/${String(choix.length)} sondes prises · ${String(fautes.length)} faute(s) d'inscription`,
);
process.exit(ratees || fautes.length ? 1 : 0);
