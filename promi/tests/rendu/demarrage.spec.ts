/**
 * L'IMPORT EST UN GESTE D'OUTIL, JAMAIS UN EFFET DU LANCEMENT (Tom, 13 déc. 2026 : « retire le réimport de L0 »). Une construction ordinaire, même
 * quand l'outil a déposé un export dans src/donnees/etat-embarque.json (la CI y dépose celui du banc), ne l'emporte pas et ne l'importe jamais :
 * installée par-dessus un état, elle ne le remplace pas ; installée à neuf, c'est un tout premier lancement (le clair, rien d'importé — l'onboarding,
 * lot 9 étape 2). Seule `npm run ios:importer` (IMPORTER=1) importe. Sonde : le réimport remis.
 */
import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sonde } from './aides.ts';

const EMBARQUE = join(import.meta.dirname, '..', '..', 'src', 'donnees', 'etat-embarque.json');
const DIST = join(import.meta.dirname, '..', '..', 'dist', 'assets');
const embarque = (): { ls: Record<string, string>; extrait: string } | null => {
  if (!existsSync(EMBARQUE)) return null;
  const x = JSON.parse(readFileSync(EMBARQUE, 'utf8')) as { ls?: Record<string, string> } & Record<string, string>;
  const ls = x.ls ?? x;
  // un long extrait de l'état exporté, tel qu'un paquet le porterait (une chaîne JSON échappée) : les titres seuls ne suffisent pas — « lire un
  // livre » est aussi une phrase d'exemple de l'app (faux rouge, CI du 13 déc.)
  return { ls, extrait: JSON.stringify((ls['promi_state'] ?? '').slice(0, 120)).slice(1, -1) };
};
/** ce que l'état porte (paroles, Cercles, Fil, prénom, thème), lu dans le stockage — sans banc, l'app n'expose rien aux tests */
const porte = (pg: Page): Promise<unknown> =>
  pg.evaluate(() => {
    const e = JSON.parse(localStorage.getItem('promi.etat.v1') ?? 'null') as {
      paroles: Array<{ id: number; title: string; status: string }>;
      cercles: Record<string, unknown>;
      fil: unknown[];
      utilisateur: { prenom: string | null };
      reglages: { theme: string };
    } | null;
    return (
      e && {
        paroles: e.paroles.map((p) => [p.id, p.title, p.status]),
        cercles: Object.keys(e.cercles),
        fil: e.fil.length,
        prenom: e.utilisateur.prenom,
        theme: e.reglages.theme,
      }
    );
  });
/** le stockage d'une app à qui l'on a fait importer `ls` (par le banc : le code même de l'import) */
async function importe(browser: Browser, ls: Record<string, string>): Promise<string> {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  await p.goto('http://127.0.0.1:5180/?banc=1');
  await p.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
  await p.evaluate(
    (x) =>
      (window as unknown as { __promi: { magasin: { importer(x: unknown): void } } }).__promi.magasin.importer({
        ls: x,
      }),
    ls,
  );
  const s = (await p.evaluate(() => JSON.stringify(Object.entries(localStorage)))) as string;
  await c.close();
  return s;
}
/** une app lancée normalement (sans banc) sur ce stockage */
async function lancer(
  browser: Browser,
  stocke: string | null,
): Promise<{ p: Page; c: BrowserContext; erreurs: string[] }> {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  if (stocke)
    await c.addInitScript((s) => {
      if (sessionStorage.getItem('__pose')) return;
      sessionStorage.setItem('__pose', '1');
      for (const [k, v] of JSON.parse(s) as Array<[string, string]>) localStorage.setItem(k, v);
    }, stocke);
  const p = await c.newPage();
  const erreurs: string[] = [];
  p.on('pageerror', (e) => erreurs.push(String(e)));
  await p.goto('http://127.0.0.1:5180/');
  await p.waitForFunction(() => !!(window as unknown as { Toile_graines?: () => unknown[] }).Toile_graines?.().length);
  await p.waitForTimeout(2000);
  return { p, c, erreurs };
}
/** la sonde : le réimport du lancement remis — l'export embarqué importé par-dessus le stockage, puis l'app relancée (ce que L0 faisait) */
async function reimport(browser: Browser, p: Page): Promise<void> {
  const x = embarque();
  if (!sonde('reimport-lancement') || !x) return;
  const s = await importe(browser, x.ls);
  await p.evaluate((t) => {
    for (const [k, v] of JSON.parse(t) as Array<[string, string]>) localStorage.setItem(k, v);
  }, s);
}

test("une construction ordinaire n'emporte pas l'export embarqué : il n'est pas dans le paquet", () => {
  const x = embarque();
  test.skip(!x || x.extrait.length < 100, 'aucun export déposé (npm run embarquer) : rien à chercher');
  // le morceau que l'import emporte (`import.meta.glob` : `etat-embarque-<empreinte>.js`), ou l'état lui-même dans un autre fichier
  const dans = readdirSync(DIST)
    .filter((f) => f.endsWith('.js'))
    .filter((f) => f.includes('embarque') || readFileSync(join(DIST, f), 'utf8').includes(x!.extrait));
  expect(dans, 'l’export embarqué dans aucun fichier du paquet').toEqual([]);
});

test("installée par-dessus un état, elle ne le remplace pas ; installée à neuf, c'est un tout premier lancement", async ({
  browser,
}) => {
  test.setTimeout(120000);
  // l'état existant : celui du banc, posé par l'app elle-même (le chemin d'un état de Tom)
  const banc = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', '..', '..', 'banc-etats', 'etat-25.json'), 'utf8'),
  ) as Record<string, string>;
  const stocke = await importe(browser, banc);
  const { p: p1, c: c1 } = await lancer(browser, stocke);
  const lu = (await p1.evaluate(() => localStorage.getItem('promi.etat.v1'))) as string;
  await c1.close();
  const avant = JSON.parse(lu) as { paroles: Array<{ id: number; title: string; status: string }> };
  expect(avant.paroles.length, 'l’état existant porte des paroles').toBeGreaterThan(0);
  // relancée (une construction neuve installée par-dessus) : l'état est celui d'avant
  const { p: p2, c: c2, erreurs } = await lancer(browser, stocke);
  await reimport(browser, p2);
  const attendu = { paroles: avant.paroles.map((p) => [p.id, p.title, p.status]) };
  expect(((await porte(p2)) as { paroles: unknown }).paroles, 'l’état existant, intact').toEqual(attendu.paroles);
  expect(erreurs).toEqual([]);
  await c2.close();
  // installée à neuf : rien d'importé, le tout premier lancement (le clair)
  const { p: p3, c: c3 } = await lancer(browser, null);
  await reimport(browser, p3);
  const neuf = (await porte(p3)) as {
    paroles: unknown[];
    cercles: unknown[];
    fil: number;
    prenom: unknown;
    theme: string;
  } | null;
  expect(
    neuf && { paroles: neuf.paroles, cercles: neuf.cercles, fil: neuf.fil, prenom: neuf.prenom },
    'rien d’importé',
  ).toEqual({ paroles: [], cercles: [], fil: 0, prenom: null });
  expect(neuf?.theme, 'le tout premier lancement : en clair').toBe('clair');
  await c3.close();
});

/**
 * LE GLISSÉ DÉPLACE LA VUE, COMME DANS LE PROTOTYPE (Tom, 20 nov. 2026 : le glissé qui changeait de monde ne servait qu'à la preuve de
 * L0, il est retiré ; le monde se change au Studio, lot 7). Le doigt est posé et levé SUR LE CANEVAS DU MOTEUR (qui arrête la propagation
 * de `pointerdown`) : le monde ne change pas, la vue appartient à la main.
 */
test('le glissé horizontal déplace la vue et ne change jamais de monde', async ({ page }) => {
  await page.goto('http://127.0.0.1:5180/');
  await page.waitForFunction(() => !!(window as unknown as { Toile?: unknown }).Toile);
  const glisser = (dx: number, dy: number): Promise<string> =>
    page.evaluate(
      async ([dx, dy]) => {
        const cv = document.getElementById('toileCv')!;
        const o = {
          pointerId: 7,
          pointerType: 'touch',
          isPrimary: true,
          bubbles: true,
          cancelable: true,
          composed: true,
        };
        cv.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: 200, clientY: 400 }));
        for (let k = 1; k <= 6; k++)
          cv.dispatchEvent(
            new PointerEvent('pointermove', { ...o, clientX: 200 + (dx * k) / 6, clientY: 400 + (dy * k) / 6 }),
          );
        cv.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: 200 + dx, clientY: 400 + dy }));
        await new Promise((r) => requestAnimationFrame(r));
        return (window as unknown as { Toile: { getTheme(): string } }).Toile.getTheme();
      },
      [dx, dy] as const,
    );
  const m0 = (await page.evaluate('Toile.getTheme()')) as string;
  expect(await glisser(-150, 10)).toBe(m0);
  expect(await glisser(150, -10)).toBe(m0);
  expect(await page.evaluate('!!window._vueMain'), 'la vue appartient à la main').toBe(true);
});
