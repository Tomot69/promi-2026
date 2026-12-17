/**
 * ARRÊTER UN PROCESSUS : SEULEMENT PAR LE NUMÉRO NOTÉ À SON LANCEMENT (Tom, 17 déc. 2026, garde-fou 12 — `webpushd`, un processus du système, a été
 * visé deux fois par « ce qui écoute sur ce port »). Ce contrôle lit chaque script du dépôt (shell, Python, TypeScript, JavaScript, les scripts de
 * package.json) et rougit sur : `pkill`, `killall` (ils visent un NOM) ; un `kill` dont la cible n'est pas une variable — un nombre écrit en dur,
 * un `$(…)` (un numéro trouvé après coup : `lsof`, `pgrep`) ; `subprocess` qui lance `pkill` ou `killall`. Passent : `kill "$PID"`, `pkill -P "$PID"` (les enfants d'un numéro noté),
 * `kill -TERM -- -"$GROUPE"`, `os.kill(pid, …)`, `process.kill(pid)`. Les lignes de commentaire ne comptent pas. Les copies reprises du prototype
 * ne sont pas des scripts : exceptées.
 */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = join(import.meta.dirname, '..', '..', '..');
/** une cible permise : une variable shell (son numéro, ou son groupe : `-$PID`), entre guillemets ou non */
const VARIABLE = /^"?-?"?\$\{?[A-Za-z_]\w*\}?"?$/;

/** les arrêts interdits d'un texte de script, ligne par ligne */
export function arretsParNom(texte: string): string[] {
  const fautes: string[] = [];
  texte.split('\n').forEach((l, i) => {
    const t = l.trim();
    if (/^(#|\/\/|\*|\/\*)/.test(t)) return;
    const faute = (): void => {
      fautes.push(`${String(i + 1)}: ${t.slice(0, 120)}`);
    };
    // `pkill -P "$PID"` (les enfants d'un numéro noté) est un arrêt PAR LE NUMÉRO ; tout autre `pkill`, et `killall`, visent un nom
    const parNumero = /(^|[^\w-])pkill\s+(-[A-Z0-9]+\s+)*-P\s+"?\$\{?[A-Za-z_]\w*\}?"?\s*(\d?>\S*\s*)*([;&|)`]|$)/.test(
      l,
    );
    if (!parNumero && /(^|[^\w-])(pkill|killall)\b/.test(l)) {
      faute();
      return;
    }
    // `kill` en commande shell : ses options (-TERM, -9, --) et ses redirections écartées, chaque cible doit être une variable
    for (const m of l.matchAll(/(?:^|[;&|(`\s])kill((?:\s+[^\s;&|)`]+)+)/g)) {
      const cibles = (m[1] ?? '')
        .trim()
        .split(/\s+/)
        .filter((w) => !/^-[A-Z0-9]+$/.test(w) && w !== '--' && !/^\d?>/.test(w));
      if (!cibles.length || cibles.some((c) => !VARIABLE.test(c))) faute();
    }
  });
  return fautes;
}

describe('arrêter un processus : par le numéro noté à son lancement, jamais par un nom', () => {
  it('sonde : pkill, killall, kill $(lsof …), kill 1234 sont pris ; kill "$SV1" et kill -TERM -- -"$G" passent', () => {
    expect(arretsParNom('pkill -f "python3 serveur.py"')).toHaveLength(1);
    expect(arretsParNom('killall Safari')).toHaveLength(1);
    expect(arretsParNom('for q in 5180; do kill $(lsof -nP -iTCP:$q -sTCP:LISTEN -t) 2>/dev/null; done')).toHaveLength(
      1,
    );
    expect(arretsParNom('kill 1234')).toHaveLength(1);
    expect(arretsParNom("subprocess.run(['pkill', '-f', 'WebKit'])")).toHaveLength(1);
    expect(arretsParNom('kill "$SV1" "$SV2" 2>/dev/null')).toHaveLength(0);
    expect(arretsParNom('kill -TERM -- -"$SV1" -"$SV2" 2>/dev/null')).toHaveLength(0);
    expect(arretsParNom('                os.kill(pid, sig)')).toHaveLength(0);
    expect(arretsParNom('# pkill ne trouve pas Python : on tue par lsof')).toHaveLength(0);
    expect(arretsParNom('kill $pid 2>/dev/null; pkill -P $pid 2>/dev/null')).toHaveLength(0);
    expect(arretsParNom('pkill -P 1234')).toHaveLength(1);
    expect(arretsParNom('pkill -P $pid -f chrome')).toHaveLength(1);
  });
  it('aucun script du dépôt n’arrête un processus par son nom', () => {
    const fichiers = execFileSync('git', ['ls-files'], { cwd: RACINE, encoding: 'utf8' })
      .split('\n')
      .filter((f) => /\.(sh|py|ts|mjs|cjs|js)$|(^|\/)package\.json$/.test(f))
      .filter((f) => !/node_modules|\/repris\/|^promi-moteur\.js$|^variantes\/|sans-tuer-par-nom\.test\.ts$/.test(f));
    const fautes: string[] = [];
    for (const f of fichiers) {
      let t = '';
      try {
        t = readFileSync(join(RACINE, f), 'utf8');
      } catch {
        continue;
      }
      for (const e of arretsParNom(t)) fautes.push(`${f}:${e}`);
    }
    expect(fautes).toEqual([]);
  });
});
