/**
 * C-342 — MEMBRES DÉPLIÉ RESTE DÉPLIÉ (Tom, 30 nov. 2026 : « quand je touche cette ligne de membre du cercle se déroule les disques et le reste glisse
 * plus bas, je peux scroller tel quel mais si je retouche quelque part ça remet en texte comme par défaut ») : le geste réel (le doigt du navigateur) —
 * déplier, défiler avec élan, toucher le titre, le fond, les marges de la carte, l'air entre les pastilles, écrire dans un champ : elle reste ; retouchée,
 * la ligne se replie en douceur ; la fiche rouverte, elle est repliée. Écart voulu au prototype : toute sa carte la repliait.
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, images, sonde, stockageCercles, P_ } from './aides.ts';

type Pt = [number, number];
const deplie = (pg: Page): Promise<boolean> => pg.evaluate(() => !!document.querySelector('#npMemb.np-ouv .ph-o'));
/** un point de l'élément, en fraction de sa boîte (amené dans la fenêtre s'il n'y est pas) */
async function point(pg: Page, sel: string, fx = 0.5, fy = 0.5): Promise<Pt> {
  return (await pg.evaluate(
    ([sel, fx, fy]) => {
      const e = document.querySelector(sel)!;
      const v = e.getBoundingClientRect();
      if (v.top < 60 || v.bottom > innerHeight - 110) e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      return [r.left + r.width * fx, r.top + r.height * fy];
    },
    [sel, fx, fy] as const,
  )) as Pt;
}
async function doigt(pg: Page, p: Pt): Promise<void> {
  // (un défilement qui vient de finir : le doigt qui l'arrête n'est pas un toucher)
  await pg.waitForTimeout(350);
  await pg.touchscreen.tap(p[0], p[1]);
  await pg.waitForTimeout(650);
}
const toucher = async (pg: Page, sel: string, fx = 0.5, fy = 0.5): Promise<void> =>
  doigt(pg, await point(pg, sel, fx, fy));
/** la ligne elle-même : son libellé */
const ligne = (pg: Page): Promise<void> => toucher(pg, '#npMemb .np-lab');

async function ouvrir(pg: Page): Promise<void> {
  await pg.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  await pg.waitForTimeout(1300);
}
async function peaufiner(pg: Page): Promise<void> {
  await toucher(pg, '#dpdTog', 0.2);
  await pg.waitForTimeout(500);
}

test('MEMBRES déplié le reste quand on défile et qu’on touche ailleurs ; la ligne retouchée le replie ; la fiche rouverte, il est replié (C-342)', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await ctx.newPage();
  const erreurs: string[] = [];
  pg.on('pageerror', (e) => erreurs.push(String(e)));
  await vraieApp(pg, { ...stockageCercles(), promi_prenom: 'Tom' });
  // la sonde : un toucher hors de la ligne replie MEMBRES
  if (sonde('membres-replie-dehors'))
    await pg.evaluate(() => {
      document.addEventListener('pointerup', (ev) => {
        const m = document.querySelector('#npMemb.np-ouv');
        if (!m || (ev.target as Element).closest('#npMemb')) return;
        m.classList.remove('np-ouv');
        m.querySelector('.s2-ctl')?.remove();
      });
    });
  await ouvrir(pg);
  await peaufiner(pg);
  expect(await deplie(pg), 'à l’ouverture de la fiche, replié').toBe(false);
  await ligne(pg);
  expect(await deplie(pg), 'la ligne touchée le déplie').toBe(true);
  // le défilement avec élan (une molette qui décroît), puis un doigt posé
  for (let v = 90; v > 2; v *= 0.8) {
    await pg.mouse.move(195, 500);
    await pg.mouse.wheel(0, v);
    await pg.waitForTimeout(16);
  }
  await pg.waitForTimeout(400);
  expect(await pg.evaluate(() => document.getElementById('dpdCorps')!.scrollTop), 'il défile').toBeGreaterThan(60);
  expect(await deplie(pg), 'le défilement ne le replie pas').toBe(true);
  await pg.evaluate(() => {
    document.getElementById('dpdCorps')!.scrollTop = 0;
  });
  const essais: Array<[string, () => Promise<void>]> = [
    ['le titre', () => toucher(pg, '#dpdCorps .s2-titre')],
    ['le fond entre deux cartes', () => toucher(pg, '#npMemb', 0.5, -0.02)],
    ['la marge gauche de la carte', () => toucher(pg, '#npMemb', 0.02, 0.6)],
    ['le bas de la carte', () => toucher(pg, '#npMemb', 0.5, 0.985)],
    [
      'l’air entre deux pastilles',
      async () => {
        const [x, y] = await point(pg, '#npMemb .ph-o');
        const h = (await pg.evaluate(
          () => document.querySelector('#npMemb .ph-o')!.getBoundingClientRect().height,
        )) as number;
        await doigt(pg, [x, y + h / 2 + 2]);
      },
    ],
    ['le libellé de DESCRIPTION', () => toucher(pg, '#npDesc .np-lab')],
    ['une personne ajoutée', () => toucher(pg, '#npMemb .ph-o[data-v="Adrien"]')],
    ['sa croix', () => toucher(pg, '#npMemb .ph-o[data-v="Adrien"] .ppo-x')],
    [
      'un champ ouvert puis refermé',
      async () => {
        await toucher(pg, '#nqNote');
        await pg.keyboard.type('ab');
        await pg.keyboard.press('Escape');
        await pg.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur();
        });
        await pg.waitForTimeout(500);
      },
    ],
    [
      'Peaufiner refermé, un mot écrit sur la fiche, Peaufiner rouvert',
      async () => {
        await peaufiner(pg);
        await toucher(pg, '#cm5Ligne');
        await pg.keyboard.type('un mot');
        await pg.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur();
        });
        await pg.waitForTimeout(800);
        await peaufiner(pg);
      },
    ],
  ];
  const perdus: string[] = [];
  for (const [nom, f] of essais) {
    await f();
    if (!(await deplie(pg))) {
      perdus.push(nom);
      await ligne(pg);
    }
  }
  expect(perdus, 'MEMBRES s’est replié en touchant').toEqual([]);
  await ligne(pg);
  expect(await deplie(pg), 'la ligne retouchée le replie').toBe(false);
  await ligne(pg);
  expect(await deplie(pg)).toBe(true);
  await pg.evaluate(`${P_}.fiche().fermer()`);
  await pg.waitForTimeout(700);
  await ouvrir(pg);
  await peaufiner(pg);
  expect(await deplie(pg), 'la fiche rouverte : replié').toBe(false);
  expect(erreurs).toEqual([]);
  await ctx.close();
});

// à l'horloge pilotée (aucune charge ne le fait rougir) : chaque image à sa place sur la courbe
test('MEMBRES se déplie et se replie en douceur : 360 ms, la carte grandit, la suite glisse avec elle, la ligne aussi (C-342, C-271)', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await ctx.newPage();
  await vraieApp(pg, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  await pg.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  await images(pg, 90);
  const toucherPilote = async (sel: string, fx: number): Promise<void> => {
    const [x, y] = await point(pg, sel, fx);
    await pg.touchscreen.tap(x, y);
  };
  await toucherPilote('#dpdTog', 0.2);
  await images(pg, 60);
  // la sonde : posé d'un coup (le mouvement réduit)
  if (sonde('membres-deplie-sec'))
    await pg.evaluate(() => {
      window.matchMedia = ((q: string) => ({
        matches: q.includes('reduce'),
        media: q,
      })) as unknown as typeof matchMedia;
    });
  const lire = (): Promise<[number, number, number]> =>
    pg.evaluate(() => {
      const m = document.querySelector<HTMLElement>('#npMemb')!;
      const l = m.querySelector('.np-lab')!.getBoundingClientRect().top - m.getBoundingClientRect().top;
      return [m.offsetHeight, document.querySelector<HTMLElement>('#npFich')!.offsetTop, l];
    });
  for (const sens of ['déplie', 'replie']) {
    const R = [await lire()];
    await toucherPilote('#npMemb .np-lab', 0.5);
    for (let k = 0; k < 30; k++) {
      R.push(await lire());
      await images(pg, 1);
    }
    const H = R.map((x) => x[0]);
    const haut = Math.max(...H);
    expect(haut, `${sens} : la liste est là`).toBeGreaterThan(180);
    expect(H.at(-1), `${sens} : arrivé`).toBe(sens === 'déplie' ? haut : 64);
    expect(
      new Set(H.filter((v) => v > 66 && v < haut - 2)).size,
      `${sens} : des hauteurs intermédiaires à l’écran`,
    ).toBeGreaterThan(15);
    for (let i = 1; i < R.length; i++) {
      // la vitesse de pointe de la courbe : 2 × l'écart / 360 ms
      expect(Math.abs(H[i]! - H[i - 1]!), `${sens}, image ${String(i)} : aucun saut`).toBeLessThanOrEqual(
        ((2 * (haut - 64)) / 360) * 16.7 + 1.5,
      );
      expect(Math.abs(R[i]![2] - R[i - 1]![2]), `${sens} : la ligne glisse`).toBeLessThan(0.6);
      expect(Math.abs(R[i]![1] - 444 - (R[i]![0] - 64)), `${sens} : la suite glisse avec elle`).toBeLessThan(1.6);
    }
  }
  await ctx.close();
});
