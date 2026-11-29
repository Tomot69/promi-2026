/**
 * LOT 6 — L'AIDE DE L'AURA, COMME LE PROTOTYPE (le « i » de l'encart ; `#auraHelp`, lot-AURA-PELOTE §6).
 *
 * Des deux côtés, l'Aura ouverte par sa porte, puis le « i » touché au même point ; « Réduire les animations » (les illustrations ne flottent pas) :
 *  · ce qu'elle dit — le sous-titre, la légende, les cartes (titres, textes), le mur de Ma Parole ! — identique ;
 *  · au repos, au pixel, deux thèmes, en haut puis défilée jusqu'au bout. Tolérance : 2 niveaux, 0 pixel au-delà.
 *  · comme le prototype (`closeAll`, puis l'aide), l'Aura se referme quand l'aide s'ouvre ; le X la rouvre (C-193 : fermer ramène d'où l'on vient).
 * L'ombre de dalle (`.tuto-fond::before`, le « ghost-ink ») : ses douze ellipses se tirent de la même graine des deux côtés (HASARD_IMPOSE, banc.ts) et
 * se comparent au pixel, sa dérive posée au départ (elle suit l'heure de chaque page) ; la dérive est jugée à part : son transform change.
 */
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deuxPilotes, images, sonde, stockageFiches, ecart, P_ } from './aides.ts';
import { image, centre, toucher } from './listes.ts';

const RES = join(import.meta.dirname, 'resultats', 'aura-aide');
const SANS_DERIVE = '#auraHelp::before{transform:none!important}';
/** l'image de l'ombre de dalle (le prototype écrit `%27` pour l'apostrophe) */
const ellipses = (pg: Page): Promise<string> =>
  pg.evaluate(() =>
    getComputedStyle(document.getElementById('auraHelp')!, '::before').backgroundImage.replaceAll('%27', "'"),
  );

async function ouvrir(P: Page, A: Page): Promise<void> {
  for (const pg of [P, A]) await pg.emulateMedia({ reducedMotion: 'reduce' });
  await P.evaluate(() => (document.getElementById('souffleBtn') as HTMLElement).click());
  await A.evaluate(`${P_}.nav.ouvrir('aura')`);
  for (let k = 0; k < 4; k++) await Promise.all([images(P, 30), images(A, 30)]);
  // le « i », touché au même point des deux côtés (celui de la vraie app)
  const [x, y] = await centre(A, '#auraInfoBtn');
  await Promise.all([toucher(P, x, y), toucher(A, x, y)]);
  for (let k = 0; k < 4; k++) await Promise.all([images(P, 30), images(A, 30)]);
}

const dit = (pg: Page): Promise<string> =>
  pg.evaluate(() => {
    const h = document.getElementById('auraHelp')!;
    const t = (s: string): (string | null | undefined)[] =>
      [...h.querySelectorAll(s)].filter((e) => e.getClientRects().length > 0).map((e) => e.textContent?.trim());
    return JSON.stringify([
      t('.ah-sub'),
      t('.ah-legend span'),
      t('.ah-badge'),
      t('.ah-list > .ah-card .ah-t'),
      t('.ah-list > .ah-card .ah-s'),
      t('.ah-locked .ah-t'),
      t('.ah-locked .ah-s'),
      getComputedStyle(h.querySelector('.ah-locked')!).filter,
    ]);
  });

async function pixel(P: Page, A: Page, nom: string): Promise<void> {
  let ip: Buffer = Buffer.alloc(0);
  let ia: Buffer = Buffer.alloc(0);
  for (let k = 0; k < 12; k++) {
    await Promise.all([images(P, 30), images(A, 30)]);
    const p2 = await image(P);
    const a2 = await image(A);
    const pose = k > 1 && p2.equals(ip) && a2.equals(ia);
    [ip, ia] = [p2, a2];
    if (pose) break;
  }
  writeFileSync(join(RES, `${nom}-prototype.png`), ip);
  writeFileSync(join(RES, `${nom}-app.png`), ia);
  const e = ecart(ip, ia);
  expect({ n: e.n, boite: e.boite }, `${nom} : pixels écartés de plus de 2 niveaux`).toEqual({ n: 0, boite: null });
}

for (const theme of ['sombre', 'clair'] as const)
  test(`l'aide de l'Aura, comme le prototype : ${theme}`, async ({ browser }) => {
    test.setTimeout(180000);
    const ls = { ...stockageFiches(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' };
    const { P, A, erreurs } = await deuxPilotes(browser, ls);
    try {
      mkdirSync(RES, { recursive: true });
      await ouvrir(P, A);
      expect(await A.evaluate(`${P_}.aideAura().ouvert()`), 'le « i » ouvre l’aide').toBe(true);
      expect(await A.evaluate(`${P_}.aura().ouvert()`), 'l’Aura se referme (le `closeAll` du prototype)').toBe(false);
      expect(await dit(A)).toBe(await dit(P));
      // O : l'ombre de dalle, à sa place et à son opacité ; elle dérive (l'horloge pilotée avance : son transform change)
      const ombre = (pg: Page): Promise<string[]> =>
        pg.evaluate(() => {
          const c = getComputedStyle(document.getElementById('auraHelp')!, '::before');
          return [c.left, c.top, c.width, c.height, c.opacity, c.backgroundSize, c.backgroundPosition].map((v) =>
            v.replace(/(\d+\.\d)\d+px/g, '$1px'),
          );
        });
      expect(await ombre(A), 'l’ombre de dalle : sa place, sa taille, son opacité').toEqual(await ombre(P));
      expect(await ellipses(A), 'l’ombre de dalle : ses douze ellipses, tirées de la même graine').toBe(
        await ellipses(P),
      );
      // la sonde : l'ombre de dalle d'une autre couleur que celle du prototype
      if (sonde('aide-ombre') && theme === 'sombre')
        await A.evaluate(() => {
          const h = document.getElementById('auraHelp')!;
          h.style.setProperty(
            '--ghost-ink',
            h.style.getPropertyValue('--ghost-ink').replaceAll('%23C8BAA4', '%23C8BA84'),
          );
        });
      const fige = [];
      for (const pg of [P, A]) fige.push(await pg.addStyleTag({ content: SANS_DERIVE }));
      // la sonde (sur « l'aide de l'Aura, comme le prototype : sombre ») : les cartes perdent 1 pt de marge
      if (sonde('aura-aide') && theme === 'sombre')
        await A.addStyleTag({ content: '#auraHelp .ah-card{padding-left:17px}' });
      await pixel(P, A, `${theme}-haut`);
      // défilée jusqu'au bout
      await P.evaluate(() => {
        document.getElementById('auraHelp')!.scrollTop = 4000;
      });
      await A.evaluate(() => {
        document.getElementById('auraHelp')!.scrollTop = 4000;
      });
      await pixel(P, A, `${theme}-bas`);
      // le X rend l'Aura
      await A.evaluate(() => {
        document.getElementById('auraHelp')!.scrollTop = 0;
      });
      const [x, y] = await centre(A, '#auraHelp .closeb');
      await toucher(A, x, y);
      for (let k = 0; k < 4; k++) await images(A, 30);
      expect(await A.evaluate(`${P_}.aideAura().ouvert()`), 'le X ferme l’aide').toBe(false);
      expect(await A.evaluate(`${P_}.aura().ouvert()`), 'l’Aura, d’où l’on vient').toBe(true);
      // O : l'ombre de dalle dérive (sans « Réduire les animations »)
      const tf = (): Promise<string> =>
        A.evaluate(() => getComputedStyle(document.getElementById('auraHelp')!, '::before').transform);
      for (const f of fige) await f.evaluate((e) => e.parentNode!.removeChild(e));
      await A.emulateMedia({ reducedMotion: 'no-preference' });
      await A.evaluate(`${P_}.nav.ouvrir('aideAura')`);
      await images(A, 30);
      const t1 = await tf();
      await images(A, 30);
      expect(await tf(), 'l’ombre de dalle dérive').not.toBe(t1);
      expect(erreurs).toEqual([]);
    } finally {
      await Promise.all([P.context().close(), A.context().close()]);
    }
  });
