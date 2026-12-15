/**
 * L'INVENTAIRE DES TEXTES AFFICHÉS (demande 2 du chef, 3 déc. 2026 : « tout en français, sans aucune faute, messages d'attente compris ») —
 * chaque chaîne du code de l'app qui peut paraître à l'écran (littéral ou morceau de gabarit), lue sur l'arbre syntaxique de TypeScript.
 * Écartés : ce qui ne s'affiche pas (classes, sélecteurs, CSS, chemins, identifiants, noms de relevé, messages de console et d'erreur),
 * et les pièces reprises (le moteur, le tracé, les flaques : ils ne portent aucun texte affiché).
 * Le test `tests/unitaires/textes.test.ts` compare à `tests/references/textes.json` : un texte ajouté ou modifié le fait rougir jusqu'à relecture.
 * node outils/textes.ts [--figer]
 */
import ts from 'typescript';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
/** les appels dont les arguments ne s'affichent jamais */
const MUETS =
  /^(noter\w*|relever\w*|.*matchMedia|Error|TypeError|RangeError|console\.\w+|.*querySelector(All)?|.*getElementById|.*closest|.*matches|.*classList\.\w+|.*setProperty|.*removeProperty|.*getPropertyValue|.*setAttribute|.*getAttribute|.*hasAttribute|.*removeAttribute|.*addEventListener|.*removeEventListener|.*dispatchEvent|.*getContext|.*createElement(NS)?|.*toBlob|.*convertToBlob|.*getItem|.*setItem|.*removeItem|.*animate|import|require|.*attachShadow|.*createImageBitmap|.*postMessage|.*fetch)$/;
const PAS_TEXTE = [
  /[{};]\s*$|^\s*[.#@:[]|\bvar\(--|\brgba?\(|\b\d+(\.\d+)?(px|ms|s|deg|%|em|rem|vh|vw)\b|^#[0-9a-f]{3,8}$/i,
  /^[\w.$/-]*$/, // un identifiant, une classe, un chemin, un nombre
  /^\s*$/,
  /^(M|L|C|Q|A|Z)[\d\s.,-]/, // un chemin SVG
  /\b(cubic-bezier|translate|scale|rotate|linear-gradient|calc)\(/,
  /^[a-z0-9-]+(\s+[a-z0-9-]+)*$/, // des classes ou des mots-clés CSS (« pp-ouvert show »)
  /[a-z-]+:[^\s/]|^(px|deg|%)\b|^[\d%,.\s]*(px|deg)?\W*$|\b(inset|polygon|translate\w*|radial-gradient|path|url)\(|^\/\/#|^image\/|\btransparent\b|^[,\s]*\)$/,
  /system-ui|sans-serif|^[\w-]+[|:][\w|:-]*$/, // une pile de polices, une clé (« aura|vide », « cercle: »)
];
/** le texte d'un morceau de HTML : ce qui est hors des balises (un morceau peut commencer au milieu d'une balise ou finir au milieu d'une autre) */
function horsBalises(s: string): string {
  if (!/[<>]|="|='/.test(s)) return s;
  let t = s;
  const g = t.indexOf('>');
  const o = t.indexOf('<');
  if (g >= 0 && (o < 0 || g < o)) t = t.slice(g + 1);
  const g2 = t.lastIndexOf('>');
  const o2 = t.lastIndexOf('<');
  if (o2 > g2) t = t.slice(0, o2);
  else if (g2 < 0 && /="|='|^\s*"/.test(t)) return '';
  return t.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
}
const lettres = /[A-Za-zÀ-ÿŒœ]/;

function fichiers(d: string): string[] {
  const r: string[] = [];
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) {
      if (n !== 'repris') r.push(...fichiers(p));
    } else if (/\.ts$/.test(n) && !/\.d\.ts$/.test(n) && n !== 'jetons.ts') r.push(p); // jetons.ts : engendré, des données (aucun texte affiché)
  }
  return r;
}

function nomAppel(n: ts.Node, sf: ts.SourceFile): string | null {
  for (let p: ts.Node | undefined = n.parent; p; p = p.parent) {
    if (ts.isCallExpression(p) || ts.isNewExpression(p)) return p.expression.getText(sf);
    if (ts.isBlock(p) || ts.isSourceFile(p)) return null;
  }
  return null;
}

export function inventaire(): Record<string, string[]> {
  const t: Record<string, Set<string>> = {};
  for (const f of fichiers(join(RACINE, 'src')).sort()) {
    const sf = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
    const rel = relative(RACINE, f);
    const prendre = (s: string, n: ts.Node): void => {
      // gardé tel quel (une espace insécable au bord d'un morceau compte : « Rien pour «\u00a0»), jugé sans ses bords
      const brut = horsBalises(s);
      const v = brut.trim();
      if (!lettres.test(v) || PAS_TEXTE.some((r) => r.test(v))) return;
      const a = nomAppel(n, sf);
      if (a && MUETS.test(a)) return;
      if (ts.isPropertyAssignment(n.parent) && n.parent.name === n) return;
      if (ts.isImportDeclaration(n.parent) || ts.isExportDeclaration(n.parent)) return;
      if (ts.isLiteralTypeNode(n.parent) || ts.isCaseClause(n.parent)) return;
      if (ts.isBinaryExpression(n.parent) && /^(===|!==|==|!=|in)$/.test(n.parent.operatorToken.getText(sf))) return;
      if (
        ts.isPropertyAssignment(n.parent) &&
        /^(doc|note|decision|pourquoi|source|mode|cle|clé)$/.test(n.parent.name.getText(sf))
      )
        return;
      (t[rel] ??= new Set()).add(brut);
    };
    const visite = (n: ts.Node): void => {
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) prendre(n.text, n);
      else if (ts.isTemplateExpression(n)) {
        prendre(n.head.text, n);
        for (const s of n.templateSpans) prendre(s.literal.text, n);
      }
      ts.forEachChild(n, visite);
    };
    visite(sf);
  }
  const r: Record<string, string[]> = {};
  for (const k of Object.keys(t).sort()) r[k] = [...t[k]!].sort();
  return r;
}

/** ce qui diffère de l'inventaire figé : les textes neufs (à relire) et les textes disparus — un texte modifié paraît dans les deux */
export function ecarts(
  ref: Record<string, string[]>,
  inv: Record<string, string[]>,
): { neufs: string[]; partis: string[] } {
  const a = new Set(Object.entries(ref).flatMap(([f, l]) => l.map((t) => f + ' › ' + t)));
  const b = new Set(Object.entries(inv).flatMap(([f, l]) => l.map((t) => f + ' › ' + t)));
  return { neufs: [...b].filter((x) => !a.has(x)), partis: [...a].filter((x) => !b.has(x)) };
}

if (process.argv[1]?.endsWith('textes.ts')) {
  const inv = inventaire();
  const n = Object.values(inv).reduce((a, b) => a + b.length, 0);
  if (process.argv.includes('--figer')) {
    writeFileSync(join(RACINE, 'tests/references/textes.json'), JSON.stringify(inv, null, 1) + '\n');
    console.log(`figé : ${String(n)} textes`);
  } else console.log(JSON.stringify(inv, null, 1));
}
