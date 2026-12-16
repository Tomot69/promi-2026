/**
 * JAMAIS rm (chef de chantier, 4 déc. 2026 ; deuxième écart le 16 déc.) — rien ne s'efface hors de la corbeille (`/usr/bin/trash`). Ce contrôle lit chaque
 * script du dépôt (shell, Python, TypeScript, JavaScript, les scripts de package.json) et rougit sur : `rm -r` / `rm -rf` où que ce soit ; un `rm` sur un
 * chemin qui n'est pas temporaire (/tmp, /private/tmp, $TMPDIR) ; `shutil.rmtree` et `rmSync(…, { recursive })` hors d'un chemin temporaire. Les copies
 * reprises du prototype (le moteur, le tracé) ne sont pas des scripts : exceptées.
 */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const TEMPORAIRE = /^["']?(\/tmp\/|\/private\/tmp\/|\$\{?TMPDIR\b|\$\{?TMP\b)/;

/** les effacements interdits d'un texte de script, ligne par ligne */
export function effacements(texte: string): string[] {
  const fautes: string[] = [];
  texte.split('\n').forEach((l, i) => {
    const sh = /(?:^|[;&|(`'"\s])(?:\/bin\/)?rm\s+((?:-[A-Za-z]+\s+)*)(["'$~./\w-][^\s;&|)`'"]*)/g;
    for (const m of l.matchAll(sh)) {
      const opts = m[1] ?? '';
      if (/-[A-Za-z]*r/i.test(opts) || !TEMPORAIRE.test(m[2] ?? ''))
        fautes.push(`${String(i + 1)}: ${l.trim().slice(0, 120)}`);
    }
    const arbre = /shutil\.rmtree\(\s*([^,)]*)|rmSync\(\s*([^,)]*),[^)]*recursive/g;
    for (const m of l.matchAll(arbre))
      if (!TEMPORAIRE.test((m[1] ?? m[2] ?? '').trim())) fautes.push(`${String(i + 1)}: ${l.trim().slice(0, 120)}`);
  });
  return fautes;
}

describe('jamais rm : la corbeille seulement', () => {
  it('sonde : rm -rf, rm sur un chemin du dépôt et shutil.rmtree sont pris ; un rm dans /tmp et la corbeille passent', () => {
    expect(effacements('rm -rf build')).toHaveLength(1);
    expect(effacements('cp a b; rm -f zz-b.html')).toHaveLength(1);
    expect(effacements("shutil.rmtree('scratchpad/v146', ignore_errors=True)")).toHaveLength(1);
    expect(effacements('rm -f "$TMPDIR/x.json"; rm /tmp/y')).toHaveLength(0);
    expect(effacements('/usr/bin/trash "$D"   # jamais rm')).toHaveLength(0);
    expect(effacements('const rm = c - w / 2;')).toHaveLength(0);
  });
  it('aucun script du dépôt n’efface hors de la corbeille', () => {
    const fichiers = execFileSync('git', ['ls-files'], { cwd: RACINE, encoding: 'utf8' })
      .split('\n')
      .filter((f) => /\.(sh|py|ts|mjs|cjs|js)$|(^|\/)package\.json$/.test(f))
      .filter((f) => !/node_modules|\/repris\/|^promi-moteur\.js$|^variantes\/|sans-rm\.test\.ts$/.test(f));
    const fautes: string[] = [];
    for (const f of fichiers) {
      let t = '';
      try {
        t = readFileSync(join(RACINE, f), 'utf8');
      } catch {
        continue;
      }
      for (const e of effacements(t)) fautes.push(`${f}:${e}`);
    }
    expect(fautes).toEqual([]);
  });
});
