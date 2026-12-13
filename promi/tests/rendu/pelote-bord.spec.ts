/**
 * C-363 (Tom, 5–9 déc. 2026) — LE BORD DE LA PELOTE. La cause : la correction de couleur du bord de v137–v138 (au-delà de 0,90 R, un pixel prenait la
 * couleur de son vis-à-vis replié à l'intérieur) REFLÉTAIT les dalles proches du bord — une dalle paraissait deux fois. La correction (Tom, 9 déc.,
 * écart nommé du moteur, repris.json) : le vis-à-vis ne donne plus que son opacité, la couleur est celle du poil du pixel lui-même, dans les deux rendus.
 * Le juge, en clair et en sombre (l'état : trois paroles tenues plantées sous Truculent — trois couleurs franches) :
 *   · dans l'Aura, un tour complet tous les 2°, par la carte graphique et par le secours ; dans Partager, à 2 048 px, tous les 4° :
 *     — chaque dalle une fois : les dalles sont la différence avec la même vue SANS ÎLES (même semis), un double est une dalle dedans et sa copie au bord ;
 *     — pas d'anneau au bord (ce que réparait v137) : la bande 0,94–0,985 R contre l'intérieur 0,84–0,90 R, sur la vue sans îles, ΔE médian ≤ 1,5 ;
 *     — les deux rendus montrent les mêmes dalles dedans, à 0,15 R près (à l'horizon, relevé sans verdict : C-338) ;
 *   ⚑ (9 déc.) les poils du bord COUCHÉS comme quand la Pelote tourne (`poserTour`, la force du repos 0,236) : dans un sens en clair, dans l'autre en
 *     sombre — figée, la Pelote ne les couche pas (`tour()` rend null), et le premier juge ne voyait que ce cas ; la dérive de l'axe fait tourner la
 *     Pelote dans un sens ou dans l'autre, au hasard ;
 *   · sans île, la Pelote est celle d'avant au pixel, bord compris (la surface douce de v137, Tom, 9 déc. : « remets »).
 * Sondes : `bord-sans-correction` (l'anneau), `bord-ancien-miroir` (les doubles), `bord-rendus-divergent` (l'ancien miroir dans le secours seul),
 * `bord-sans-douceur` (la couleur du poil du pixel partout au bord : la surface douce perdue).
 * `BORD_ESSAI` (JSON de remplacements [ancien, neuf]) réécrit le moteur dans la page ET dans l'ouvrier ; `BORD_DEBUG` garde les images (`BORD_TOUT` :
 * toutes) ; `BORD_PAS`, `BORD_DE`, `BORD_A` règlent le tour ; `BORD_TEMOIN` compare deux pages au même code (le bruit de l'instrument) ; `BORD_TOUR` (1 ou -1) force le sens des poils couchés.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { vraieApp, sonde, stockageFiches, P_ } from './aides.ts';

const AURA = `${P_}.aura()`;
/** le seuil de l'anneau (ΔE médian) : tenu aujourd'hui au pire à 0,81 ; sans aucune correction du bord (le défaut de v137), 2,15 à 3,42 — mesuré le 7 déc. */
const SEUIL_ANNEAU = 1.5;
const PAS = Number(process.env['BORD_PAS'] ?? '2');
const D = 2; // la densité de la capture
/** le rayon de la boule (pt) : 116 × 251/242 (C-362), au centre de la boîte de la Pelote */
const RB = (116 * 251) / 242;

/** le moteur posé dans la page (et dans l'ouvrier), réécrit à la volée : `sans` retire toute correction de couleur du bord */
/** les remplacements de C-363 dans l'écart nommé du moteur (repris.json : [neuf, ancien]) — le premier : la carte graphique ; le second : le secours */
const C363 = (
  JSON.parse(readFileSync(join(import.meta.dirname, '../../src/repris.json'), 'utf8')) as Record<
    string,
    { ecart?: { remplacements: [string, string][] } }
  >
)['moteur/repris/pelote-moteur.js']!.ecart!.remplacements.filter(
  // C-376 : la table de la marque (`COLI`) ne change plus aucune couleur — elle reste quand on défait C-363 (le versement la lit)
  ([n]) => n.includes('f.a>0.0?f.rgb') || (n.includes('C-363') && !n.includes('COLI')),
);
function reecrire(sans: boolean): string {
  const r: [string, string][] = [];
  if (sans) r.push(['w=w*w*(3.0-2.0*w)*uA;', 'w=0.0;'], ['_bp=_B.P[_bq];', '_bp=0;']);
  // les sondes de C-363 : l'ancien miroir partout ; l'ancien miroir dans le secours seul (les deux rendus divergent)
  if (sonde('bord-ancien-miroir')) for (const [n, a] of C363) r.push([n, a]);
  if (sonde('bord-rendus-divergent')) r.push([C363[1]![0], C363[1]![1]]);
  // la règle du 9 déc. au matin (la couleur du poil du pixel partout au bord) : plus de double, mais plus de surface douce non plus (Tom : « remets »)
  if (sonde('bord-sans-douceur')) {
    const gl = C363[0]![0];
    r.push([
      gl,
      gl.slice(0, gl.indexOf('bool ile=')) +
        'vec3 ci=(f.a>0.0?f.rgb:uCorps)*ga+uCorps*(1.0-ga); ' +
        gl.slice(gl.indexOf('pm=mix')),
    ]);
  }
  if (process.env['BORD_ESSAI']) r.push(...(JSON.parse(process.env['BORD_ESSAI']) as [string, string][]));
  return `(() => { const R = ${JSON.stringify(r)}; const ap = Node.prototype.appendChild;
    Node.prototype.appendChild = function (n) {
      if (n && n.tagName === 'SCRIPT' && n.text && n.text.includes('PeloteMoteur')) { let t = n.text; for (const [a, b] of R) { if (!t.includes(a)) throw new Error('réécriture : ' + a.slice(0, 40)); t = t.split(a).join(b); } n.text = t; }
      return ap.call(this, n); };
    // l'ouvrier (C-350) calcule l'état des poils sur le texte du moteur qu'on lui envoie : il est réécrit de même
    const pm = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...r) {
      if (m && typeof m.source === 'string' && m.source.includes('PeloteMoteur')) { let t = m.source; for (const [a, b] of R) t = t.split(a).join(b); m = { ...m, source: t }; }
      return pm.call(this, m, ...r); }; })()`;
}

type Lab = [number, number, number];
function lab(r: number, g: number, b: number): Lab {
  const f = (c: number): number => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [f(r), f(g), f(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const h = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * h(y) - 16, 500 * (h(x) - h(y)), 200 * (h(y) - h(z))];
}
const dE = (a: Lab, b: Lab): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

interface Image {
  png: PNG;
  c: [number, number];
  /** le rayon de la boule, en pixels de l'image */
  r: number;
}
/** une vue de la Pelote : la capture de sa boîte, son centre (px) */
async function vue(page: Page, deg: number): Promise<Image> {
  await page.evaluate(
    `(()=>{const p=${AURA}.pelote();p.fige(true);p.poserVue(${String((deg * Math.PI) / 180)},0.32);p.peindre();})()`,
  );
  const r = await page.evaluate(() => {
    const q = document.querySelector('#auraScreen .au-bo')!.getBoundingClientRect();
    return { x: q.left, y: q.top, width: q.width, height: q.height };
  });
  const png = PNG.sync.read(await page.screenshot({ clip: r }));
  return { png, c: [png.width / 2, png.height / 2], r: RB * D };
}

type Morceau = { n: number; c: Lab; x: number; y: number };
/**
 * les morceaux de dalle d'une vue : les pixels de la boule qui diffèrent (ΔE > 12) de la même vue SANS ÎLES (même semis, même vue : la différence,
 * ce sont exactement les dalles), réunis par blocs de 2 px (un bloc : 2 pixels sur 4), en 8-connexité après une dilatation d'un bloc (le poil est
 * épars) ; un morceau compte à partir de 4 blocs — le morceau mince d'un double au bord en fait une dizaine
 */
function morceaux(im: Image, ref: Image): Morceau[] {
  const { png, c } = im;
  const B = 2;
  const W = Math.ceil(png.width / B);
  const H = Math.ceil(png.height / B);
  const R = im.r;
  const cpt = new Uint8Array(W * H);
  const sum = new Map<number, number[]>();
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      if (Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]) > R * 0.995) continue;
      const i = (y * png.width + x) * 4;
      const L = lab(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
      if (dE(L, lab(ref.png.data[i]!, ref.png.data[i + 1]!, ref.png.data[i + 2]!)) <= 12) continue;
      const k = ((y / B) | 0) * W + ((x / B) | 0);
      cpt[k]!++;
      const t = sum.get(k) ?? [0, 0, 0, 0];
      t[0]! += L[0];
      t[1]! += L[1];
      t[2]! += L[2];
      t[3]!++;
      sum.set(k, t);
    }
  const v = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) if (cpt[k]! >= 2) v[k] = 1;
  const dil = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (v[y * W + x])
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++)
            if (x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) dil[(y + j) * W + x + i] = 1;
  const lbl = new Int32Array(W * H).fill(-1);
  const out: Morceau[] = [];
  for (let s0 = 0; s0 < W * H; s0++) {
    if (!dil[s0] || lbl[s0]! >= 0) continue;
    const id = s0;
    lbl[s0] = id;
    const pile = [s0];
    const acc = [0, 0, 0, 0];
    let n = 0;
    let sx = 0;
    let sy = 0;
    while (pile.length) {
      const k = pile.pop()!;
      const x = k % W;
      const y = (k / W) | 0;
      if (v[k]) {
        n++;
        const t = sum.get(k)!;
        for (let q = 0; q < 4; q++) acc[q]! += t[q]!;
        sx += (x + 0.5) * B;
        sy += (y + 0.5) * B;
      }
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const xx = x + i;
          const yy = y + j;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const kk = yy * W + xx;
          if (dil[kk] && lbl[kk]! < 0) {
            lbl[kk] = id;
            pile.push(kk);
          }
        }
    }
    if (n >= 4) out.push({ n, c: [acc[0]! / acc[3]!, acc[1]! / acc[3]!, acc[2]! / acc[3]!], x: sx / n, y: sy / n });
  }
  return out;
}
/**
 * UN DOUBLE : deux morceaux de la même couleur (ΔE < 25 : la même dalle, ombrée autrement au bord), l'un une île DEDANS (30 blocs au moins, son centre à
 * 0,88 R au plus : la dalle qu'on voit entière), l'autre sa COPIE contre le bord (son centre à 0,95 R au moins — les copies de l'ancienne règle, mesurées,
 * sont centrées de 0,97 à 0,985 R), à moins de 0,45 R l'un de l'autre. ⚠ Deux faux doubles, pris par les premières écritures (9 déc.) : une île qui
 * ENTRE par le bord, bande mince que le poil coupe en deux (secours, 70° et 92°) ; une île CLAIRSEMÉE (l'état de Tom, Atrabilaire : ses morceaux de 0,8
 * à 0,94 R, et le moucheté du poil, de la couleur de l'île) — vues à l'image contre l'ancienne règle, qui, elle, pose ses copies contre le bord
 */
function doublesDe(ms: Morceau[], im: Image): number {
  const R = im.r;
  const rho = (m: Morceau): number => Math.hypot(m.x - im.c[0], m.y - im.c[1]) / R;
  let n = 0;
  for (let i = 0; i < ms.length; i++)
    for (let j = i + 1; j < ms.length; j++) {
      const [a, b] = rho(ms[i]!) <= rho(ms[j]!) ? [ms[i]!, ms[j]!] : [ms[j]!, ms[i]!];
      if (
        a.n >= 30 &&
        rho(a) <= 0.88 &&
        rho(b) >= 0.95 &&
        dE(a.c, b.c) < 25 &&
        Math.hypot(a.x - b.x, a.y - b.y) < 0.45 * R
      ) {
        n++;
        if (process.env['BORD_DEBUG'])
          console.log(
            `  paire : ${[a, b].map((m) => `${String(m.n)} blocs à ${rho(m).toFixed(2)} R, L${m.c.map((v) => Math.round(v)).join('/')}`).join(' — ')}`,
          );
      }
    }
  return n;
}
/**
 * l'anneau : l'écart de couleur médian entre la bande du bord (0,94–0,985 R) et l'intérieur (0,84–0,90 R), sur 36 secteurs — mesuré sur la vue SANS
 * ÎLES, TOUS les secteurs, tous les pixels. ⚠ La première écriture sautait un secteur dès qu'un pixel s'écartait du sol (« une dalle ») : un anneau
 * SOMBRE entier passait donc sous elle (9 déc., un essai de la règle du secours : ΔE 0,05 rendu pour un anneau noir)
 */
function anneau(im: Image): { med: number; bande: Lab; dedans: Lab } {
  const { png, c } = im;
  const R = im.r;
  const ecarts: number[] = [];
  const tb: number[] = [0, 0, 0];
  const td: number[] = [0, 0, 0];
  let nb = 0;
  for (let s = 0; s < 36; s++) {
    const a0 = (s / 36) * Math.PI * 2;
    const moy = (r0: number, r1: number): Lab | null => {
      const t: number[] = [0, 0, 0];
      let n = 0;
      for (let r = r0 * R; r <= r1 * R; r += 0.5)
        for (let a = a0; a < a0 + Math.PI / 18; a += 0.5 / r) {
          const x = Math.round(c[0] + r * Math.cos(a));
          const y = Math.round(c[1] + r * Math.sin(a));
          const i = (y * png.width + x) * 4;
          const L = lab(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
          for (let q = 0; q < 3; q++) t[q]! += L[q]!;
          n++;
        }
      return n ? [t[0]! / n, t[1]! / n, t[2]! / n] : null;
    };
    const b = moy(0.94, 0.985);
    const d = moy(0.84, 0.9);
    if (!b || !d) continue;
    ecarts.push(dE(b, d));
    for (let q = 0; q < 3; q++) {
      tb[q]! += b[q]!;
      td[q]! += d[q]!;
    }
    nb++;
  }
  ecarts.sort((x, y) => x - y);
  const med = ecarts.length ? ecarts[ecarts.length >> 1]! : 0;
  return { med, bande: tb.map((x) => x / Math.max(1, nb)) as Lab, dedans: td.map((x) => x / Math.max(1, nb)) as Lab };
}

/** l'état d'une dalle par couleur : l'état des fiches, dont une seule parole tenue par ton de la palette (les autres passent « en cours ») */
const TENUES = (process.env['BORD_TENUES'] ?? '146,152,158').split(',').map(Number);
function uneParCouleur(): Record<string, string> {
  const ls = stockageFiches(false);
  const st = JSON.parse(ls['promi_state']!) as {
    promises: Array<{
      id: number;
      status: string;
      dalle?: { ci: number; lit: number };
      monde?: { m: string; p: string; h: number };
    }>;
  };
  for (const p of st.promises) if (p.status === 'tenu' && !TENUES.includes(p.id)) p.status = 'encours';
  // ⚠ sous Ingénu (la palette de plantation du jeu), une dalle prend la couleur de sa NATURE : deux Promi tenus font deux îles du même bleu nuit,
  // côte à côte — le juge les prenait pour un double (9 déc.). Les trois paroles sont donc plantées sous Truculent, ses trois premiers tons
  // (orange vif, cyan, violet) : trois couleurs qu'on ne confond ni entre elles ni avec le sol
  for (const p of st.promises)
    if (TENUES.includes(p.id)) {
      p.dalle = { ci: TENUES.indexOf(p.id), lit: 0 };
      p.monde = { m: 'encre', p: 'truculent', h: 0 };
    }
  ls['promi_state'] = JSON.stringify(st);
  return ls;
}

async function ouvrir(
  browser: Browser,
  theme: 'clair' | 'sombre',
  gl: boolean,
  reecrit: string | null,
  sansIles = false,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: D });
  const page = await ctx.newPage();
  if (!gl) await page.addInitScript('window._peloteGL = false;');
  if (reecrit) await page.addInitScript(reecrit);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // `BORD_ETAT` : l'état de la vraie app exporté de l'iPhone (etats/, hors dépôt — l'état réel de Tom, jamais dans la CI : `promi.etat.v1`, schéma 4),
  // chargé tel quel par le magasin, le thème posé ; sinon l'état d'une dalle par couleur. ⚠ Passé à `vraieApp` (l'import d'un export du PROTOTYPE),
  // il n'était pas lu : 0 parole (9 déc., un premier tour « sur l'état de Tom » ne valait rien) — d'où la vérification qui suit
  if (process.env['BORD_ETAT']) {
    const ls = (JSON.parse(readFileSync(process.env['BORD_ETAT'], 'utf8')) as { ls: Record<string, string> }).ls;
    const e = JSON.parse(ls['promi.etat.v1']!) as { reglages: Record<string, unknown> };
    e.reglages['theme'] = theme;
    await page.goto('http://127.0.0.1:5180/?banc=1');
    await page.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
    await page.evaluate(async (x) => {
      const p = (
        window as unknown as { __promi: { magasin: { importer(x: unknown): void }; demarrer(): Promise<void> } }
      ).__promi;
      p.magasin.importer(x);
      await p.demarrer();
    }, e);
    await page.waitForTimeout(1500);
    const n = (await page.evaluate(`${P_}.magasin.etat().paroles.filter((p) => p.status === 'tenu').length`)) as number;
    expect(n, "l'état exporté est chargé : ses paroles tenues").toBeGreaterThan(0);
  } else
    await vraieApp(page, {
      ...uneParCouleur(),
      promi_prenom: 'Tom',
      promi_theme: theme === 'clair' ? 'light' : 'dark',
    });
  await page.evaluate(`${P_}.nav.ouvrir('aura')`);
  await page.waitForFunction(`!!document.querySelector('#auraScreen.couvre')`, null, { timeout: 30000 });
  await page.evaluate(
    `(()=>{const p=${AURA}.pelote();p.poserTirages({solTire:0,corpsOrdre:[2,1,0],corpsIdx:2,texteOrdre:[1,2,3,0],solEvite:-1});p.souffleU(0);p.fige(true);p.sansIles(${String(sansIles)});p.poserTour([${String((process.env['BORD_TOUR'] ? Number(process.env['BORD_TOUR']) : theme === 'clair' ? 1 : -1) * 0.236)},0]);document.querySelector('#auraScreen .au-rot').style.transform='rotate(0deg)';})()`,
  );
  await page.waitForTimeout(sansIles ? 4000 : 1500);
  return { page, close: () => ctx.close() };
}

const solCorps = async (page: Page): Promise<{ sol: Lab; corps: Lab | null; gl: boolean }> => {
  const c = (await page.evaluate(`${AURA}.pelote().couleurs()`)) as { sol: number[]; corps: number[] | null };
  return {
    sol: lab(c.sol[0]!, c.sol[1]!, c.sol[2]!),
    corps: c.corps ? lab(c.corps[0]!, c.corps[1]!, c.corps[2]!) : null,
    gl: (await page.evaluate(`${AURA}.pelote().etat().gl`)) as boolean,
  };
};

/** un tour de la Pelote, de `deb` à `fin` degrés : les doubles, l'anneau, l'accord des deux rendus */
async function tour(
  browser: Browser,
  theme: 'clair' | 'sombre',
  deb: number,
  fin: number,
): Promise<{ doubles: string[]; anneaux: string[]; rendus: string[]; horizon: number; vues: number; pire: number }> {
  const sans = sonde('bord-sans-correction');
  const re = reecrire(sans);
  const A = await ouvrir(browser, theme, true, re);
  const A0 = await ouvrir(browser, theme, true, re, true);
  const S = await ouvrir(browser, theme, false, re);
  const S0 = await ouvrir(browser, theme, false, re, true);
  const ca = await solCorps(A.page);
  const cs = await solCorps(S.page);
  expect(ca.gl, 'la carte graphique peint').toBe(true);
  expect(cs.gl, 'le secours peint').toBe(false);
  const out = {
    doubles: [] as string[],
    anneaux: [] as string[],
    rendus: [] as string[],
    horizon: 0,
    vues: 0,
    pire: 0,
  };
  for (let deg = deb; deg < fin; deg += PAS) {
    let vuesA: Array<readonly [number, number]> = [];
    let tousA: Array<readonly [number, number]> = [];
    let grandesA: Array<readonly [number, number]> = [];
    for (const [nom, P, P0] of [
      ['carte', A.page, A0.page],
      ['secours', S.page, S0.page],
    ] as const) {
      const im = await vue(P, deg);
      const ref = await vue(P0, deg);
      const ms = morceaux(im, ref);
      const dbl = doublesDe(ms, im);
      if (process.env['BORD_DEBUG'] && (process.env['BORD_TOUT'] || dbl))
        writeFileSync(`${process.env['BORD_DEBUG']}/${theme}-${nom}-${String(deg)}.png`, PNG.sync.write(im.png));
      if (process.env['BORD_DEBUG'] && dbl) console.log(`${theme} ${nom} ${String(deg)}°`);
      if (dbl) out.doubles.push(`${nom} ${String(deg)}° : ${String(dbl)} double(s), ${String(ms.length)} morceaux`);
      const an = anneau(ref);
      out.pire = Math.max(out.pire, an.med);
      if (an.med > SEUIL_ANNEAU) out.anneaux.push(`${nom} ${String(deg)}° : anneau ΔE ${an.med.toFixed(1)}`);
      // l'accord des deux rendus : chaque île d'un rendu (de 30 blocs au moins, dans la boule) a dans l'autre une île à moins de 0,08 R — les
      // mêmes dalles, aux mêmes places (les tons du secours, plus pâles, ne comptent pas : C-338). ⚠ Un compte « dedans / au bord » (9 déc.) basculait
      // pour une île centrée près de sa limite : un faux désaccord
      const pos = (m: Morceau): readonly [number, number] => [m.x / im.r, m.y / im.r];
      const dans = ms.filter((m) => Math.hypot(m.x - im.c[0], m.y - im.c[1]) <= 0.95 * im.r);
      // les îles qu'on voit DEDANS (centre à 0,85 R au plus) : à l'horizon, une île qui entre ou qui sort ne paraît pas au même instant dans les deux
      // rendus (le secours compose son bord autrement, C-338) — relevé à part, sans verdict
      const iles = dans.filter((m) => m.n >= 30 && Math.hypot(m.x - im.c[0], m.y - im.c[1]) <= 0.85 * im.r).map(pos);
      const tous = dans.map(pos);
      if (nom === 'carte') {
        vuesA = iles;
        tousA = tous;
        grandesA = dans.filter((m) => m.n >= 30).map(pos);
        out.vues++;
      } else {
        // une grande île d'un rendu a, dans l'autre, un morceau (de toute taille) à moins de 0,15 R — à peu près le demi-diamètre d'une île : une île
        // absente d'un rendu n'a rien à cette distance. ⚠ À 0,08 R (9 déc.) : une bande mince à l'horizon passait le seuil de 30 blocs dans un rendu et
        // pas dans l'autre (86°) ; et sous Linux (la CI de 273a044, sombre, 102°) une même île découpée autrement par chaque rendu déplaçait son centre
        const seule = (
          P: ReadonlyArray<readonly [number, number]>,
          Q: ReadonlyArray<readonly [number, number]>,
        ): number => P.filter(([x, y]) => !Q.some(([u, v]) => Math.hypot(x - u, y - v) < 0.15)).length;
        const a = seule(vuesA, tous);
        const b = seule(iles, tousA);
        const grandes = dans.filter((m) => m.n >= 30).map(pos);
        if (seule(grandesA, tous) || seule(grandes, tousA)) out.horizon++;
        if (a || b)
          out.rendus.push(
            `${String(deg)}° : ${String(a)} île(s) de la carte sans pareille dans le secours, ${String(b)} du secours sans pareille`,
          );
      }
    }
  }
  for (const x of [A, A0, S, S0]) await x.close();
  return out;
}

/**
 * une vue de la Pelote du PARTAGE : l'état à 2 048 px (`imageNette`, construit une fois), repeint sous la vue par `rendreNette` — l'image même de
 * Partager —, posée sur le fond de la page et ramenée à 1 024 px pour la mesure ; son centre et son rayon lus sur sa partie opaque
 */
async function vueNette(page: Page, deg: number, fond: string): Promise<Image> {
  const url = (await page.evaluate(
    `(() => { const c = ${AURA}.pelote().rendreNette({ lac: ${String((deg * Math.PI) / 180)}, tan: 0.32 }); if (!c) return null;
      const o = document.createElement('canvas'); o.width = o.height = 1024; const g = o.getContext('2d');
      g.fillStyle = '${fond}'; g.fillRect(0, 0, 1024, 1024); g.drawImage(c, 0, 0, 1024, 1024); return o.toDataURL('image/png'); })()`,
  )) as string | null;
  expect(url, 'la Pelote nette du partage est construite').not.toBeNull();
  const png = PNG.sync.read(Buffer.from(url!.split(',')[1]!, 'base64'));
  return { png, c: [511.5, 511.5], r: 397 };
}
async function construireNette(page: Page): Promise<void> {
  await page.evaluate(`new Promise((ok) => ${AURA}.pelote().imageNette({ lac: 0, tan: 0.32 }, () => ok(0)))`);
}
/** un tour de la Pelote du partage, à 2 048 px (la carte graphique seule : sans elle, Partager garde l'image de l'Aura) */
async function tourNette(
  browser: Browser,
  theme: 'clair' | 'sombre',
  pas: number,
): Promise<{ doubles: string[]; anneaux: string[]; vues: number; pire: number }> {
  const sans = sonde('bord-sans-correction');
  const re = reecrire(sans);
  const A = await ouvrir(browser, theme, true, re);
  const A0 = await ouvrir(browser, theme, true, re, true);
  await construireNette(A.page);
  await construireNette(A0.page);
  const fond = theme === 'clair' ? '#EAD9B9' : '#050302';
  const out = { doubles: [] as string[], anneaux: [] as string[], vues: 0, pire: 0 };
  for (let deg = 0; deg < 360; deg += pas) {
    const im = await vueNette(A.page, deg, fond);
    const ref = await vueNette(A0.page, deg, fond);
    const ms = morceaux(im, ref);
    const dbl = doublesDe(ms, im);
    if (process.env['BORD_DEBUG'] && (process.env['BORD_TOUT'] || dbl))
      writeFileSync(`${process.env['BORD_DEBUG']}/${theme}-nette-${String(deg)}.png`, PNG.sync.write(im.png));
    if (dbl) out.doubles.push(`partage ${String(deg)}° : ${String(dbl)} double(s), ${String(ms.length)} morceaux`);
    const an = anneau(ref);
    out.pire = Math.max(out.pire, an.med);
    if (an.med > SEUIL_ANNEAU) out.anneaux.push(`partage ${String(deg)}° : anneau ΔE ${an.med.toFixed(1)}`);
    out.vues++;
  }
  for (const x of [A, A0]) await x.close();
  return out;
}

for (const theme of ['clair', 'sombre'] as const) {
  test(`C-363 : dans l'Aura, sur un tour complet, par les deux rendus — chaque dalle une fois, pas d'anneau : ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(1_500_000);
    const r = await tour(browser, theme, Number(process.env['BORD_DE'] ?? '0'), Number(process.env['BORD_A'] ?? '360'));
    console.log(
      `C-363 ${theme}, Aura : ${String(r.vues)} vues, anneau médian le pire ΔE ${r.pire.toFixed(2)}, ${String(r.doubles.length)} doubles, ${String(r.rendus.length)} désaccords des rendus (dedans), ${String(r.horizon)} vues où une île de l'horizon ne paraît que dans un rendu (relevé, C-338)`,
    );
    if (process.env['BORD_DEBUG']) console.log([...r.doubles, ...r.rendus].join('\n'));
    expect(
      r.anneaux,
      'pas d’anneau de couleur au bord (v137 : « la fourrure du bord prend les couleurs de l’intérieur »)',
    ).toEqual([]);
    expect(r.doubles, 'une dalle ne paraît jamais deux fois (C-363)').toEqual([]);
    expect(r.rendus, 'la carte graphique et le secours montrent les mêmes dalles').toEqual([]);
  });
  test(`C-363 : sans île, la Pelote est celle d'avant au pixel, bord compris — la surface douce du bord (v137) : ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(600_000);
    // la règle du bord ne change que là où une île serait reflétée : sans île, toute l'image est celle d'avant (Tom, 9 déc. : « remets la surface douce »)
    const ancien = `(() => { const R = ${JSON.stringify(C363.map(([n, a]) => [n, a]))}; const ap = Node.prototype.appendChild;
      Node.prototype.appendChild = function (n) { if (n && n.tagName === 'SCRIPT' && n.text && n.text.includes('PeloteMoteur')) { let t = n.text; for (const [a, b] of R) t = t.split(a).join(b); n.text = t; } return ap.call(this, n); };
      const pm = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (m && typeof m.source === 'string' && m.source.includes('PeloteMoteur')) { let t = m.source; for (const [a, b] of R) t = t.split(a).join(b); m = { ...m, source: t }; } return pm.call(this, m, ...r); }; })()`;
    const fautes: string[] = [];
    for (const gl of [true, false]) {
      // SANS ÎLES : le poil d'une île n'est pas le même d'une page à l'autre (mesuré le 9 déc. : deux pages au MÊME code diffèrent de 46 à 1 719
      // pixels sur les vues qui portent des îles, 0 sur les autres) — la Pelote sans îles est, elle, la même au pixel ; les îles sont jugées par
      // les tests du tour (une fois chacune, entière)
      const N = await ouvrir(browser, theme, gl, reecrire(false), true);
      const O = await ouvrir(browser, theme, gl, process.env['BORD_TEMOIN'] ? reecrire(false) : ancien, true);
      for (let deg = 0; deg < 360; deg += 30) {
        const a = await vue(N.page, deg);
        const b = await vue(O.page, deg);
        let n = 0;
        for (let k = 0; k < a.png.data.length; k += 4)
          if ([0, 1, 2].some((q) => a.png.data[k + q] !== b.png.data[k + q])) n++;
        if (n) fautes.push(`${gl ? 'carte' : 'secours'} ${String(deg)}° : ${String(n)} pixels changés`);
      }
      await N.close();
      await O.close();
    }
    expect(fautes, 'sans île, la même image, bord compris').toEqual([]);
  });
  test(`C-363 : dans Partager, à 2 048 px, sur un tour complet — chaque dalle une fois, pas d'anneau : ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(1_500_000);
    const r = await tourNette(browser, theme, 4);
    console.log(
      `C-363 ${theme}, Partager : ${String(r.vues)} vues, anneau médian le pire ΔE ${r.pire.toFixed(2)}, ${String(r.doubles.length)} doubles`,
    );
    expect(r.anneaux, 'pas d’anneau de couleur au bord').toEqual([]);
    expect(r.doubles, 'une dalle ne paraît jamais deux fois (C-363)').toEqual([]);
  });
}
