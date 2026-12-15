/**
 * LOT 5 — LA FICHE D'UN CERCLE AU DOIGT (redteam_cercle_defile, redteam_cercle_plus, redteam_cercle_membres ; C-238, C-243, C-230).
 *
 *  · LE FIL DÉFILE (C-238) : la fiche défilée à 60, 140, 250 pt et jusqu'au bout — la même image que le prototype (la vague qui monte puis se couche
 *    à plat sous le plateau, C-259 ; les lignes qui passent sous le bloc collé ; le bout du défilement : la dernière ligne entière au-dessus de lui) ;
 *  · « PLANTER DANS LE CERCLE » (C-230) : le menu (Chiche, Promi) au pixel ; un toucher à côté le referme ; Promi puis Chiche ouvrent la page + de leur
 *    nature, rattachée au Cercle, ses membres déjà choisis (« à qui », « qui ose ? »).
 * Mêmes exceptions que cercle.spec.ts (M1 la matière, M2 le grain des anneaux).
 */
import { test, expect, type Page } from '@playwright/test';
import { deuxPilotes, sonde, stockageCercles, vraieApp, P_, type Zone } from './aides.ts';
import { comparer, ouvrirCercle, stockageCerclesIdentite } from './cercles.ts';
import { toucherDeux, poser } from './listes.ts';

const defiler = async (P: Page, A: Page, s: number): Promise<[number, number]> => {
  const p = await P.evaluate((s) => {
    const d = document.getElementById('detailPoster')!;
    d.scrollTop = s;
    return d.scrollTop;
  }, s);
  const a = await A.evaluate((s) => {
    const d = document.getElementById('dpDefile')!;
    d.scrollTop = s;
    return d.scrollTop;
  }, s);
  await poser(P, A, 4);
  return [p, a];
};

test('le fil d’un Cercle défile comme le prototype : 60, 140, 250 pt, jusqu’au bout, puis revenu en haut', async ({
  browser,
}) => {
  const { P, A, erreurs } = await deuxPilotes(browser, { ...stockageCerclesIdentite(), promi_prenom: 'Tom' });
  try {
    // la sonde : le trait plat de la jonction absent (la vague ne se couche plus sous le plateau, C-259)
    if (sonde('cercle-defile-court'))
      await A.addStyleTag({ content: '#detailPoster #v195Plat{display:none!important}' });
    await ouvrirCercle(P, A, 'n1');
    for (const s of [60, 140, 250, 5000, 0]) {
      const [p, a] = await defiler(P, A, s);
      expect(a, `le défilement (${String(s)})`).toBe(p);
      await comparer(P, A, `defile-${String(s)}`);
    }
    expect(erreurs).toEqual([]);
  } finally {
    await Promise.all([P.context().close(), A.context().close()]);
  }
});

// le prototype : `selNuee` est une déclaration `let` (pas une propriété de `window`, le piège de `createKind`, v177a) — lue par une expression
const etatPlus = (pg: Page, proto: boolean): Promise<string> =>
  proto
    ? pg.evaluate(`(() => { const cs = document.getElementById('createSheet');
        return JSON.stringify([cs.classList.contains('pp-chiche') ? 'chiche' : 'promi', String(window._phrase.qui), selNuee]); })()`)
    : pg.evaluate(`(() => { const e = ${P_}.pagePlus().etat().phrase;
        return JSON.stringify([e.nat, e.qui.join(', '), e.cercle]); })()`);

for (const nat of ['promi', 'chiche'] as const)
  test(`« Planter dans le Cercle » : le menu, puis ${nat === 'promi' ? 'Promi' : 'Chiche'} — la page + rattachée au Cercle, ses membres choisis`, async ({
    browser,
  }) => {
    const { P, A, erreurs } = await deuxPilotes(browser, { ...stockageCerclesIdentite(), promi_prenom: 'Tom' });
    try {
      // la sonde (sur « … Promi … ») : « Planter dans le Cercle » n'ouvre plus rien
      if (sonde('cercle-planter-sourd') && nat === 'promi')
        await A.evaluate(() => {
          document.addEventListener(
            'pointerdown',
            (ev) => {
              if ((ev.target as Element | null)?.closest('#nfAdd')) ev.stopImmediatePropagation();
            },
            true,
          );
        });
      await ouvrirCercle(P, A, 'n1');
      await toucherDeux(P, A, '#nfAdd');
      await poser(P, A, 3);
      await comparer(P, A, `menu-${nat}`);
      // plusieurs membres (leur ligne diffère : C-341), une fois le menu comparé
      await P.evaluate("NUEEMEM.n1 = ['Rachel', 'Marion']");
      await A.evaluate(`${P_}.magasin.membresCercle('n1', ['Rachel', 'Marion'])`);
      await toucherDeux(P, A, `#cpChoix .cp-pil[data-k="${nat}"]`);
      await poser(P, A, 30);
      expect(await etatPlus(A, false)).toBe(JSON.stringify([nat, 'Rachel, Marion', 'n1']));
      const p = JSON.parse(await etatPlus(P, true)) as string[];
      expect([p[0], p[1], p[2]], 'le prototype').toEqual([nat, 'Rachel, Marion', 'n1']);
      expect(erreurs).toEqual([]);
    } finally {
      await Promise.all([P.context().close(), A.context().close()]);
    }
  });

test('le menu de « Planter dans le Cercle » : un toucher à côté le referme et n’actionne rien', async ({ browser }) => {
  const { P, A, erreurs } = await deuxPilotes(browser, { ...stockageCerclesIdentite(), promi_prenom: 'Tom' });
  try {
    await ouvrirCercle(P, A, 'n1');
    await toucherDeux(P, A, '#nfAdd');
    // à côté : sur le titre du Cercle (rien ne s'ouvre dessous)
    await toucherDeux(P, A, '#dptTitre');
    await poser(P, A, 6);
    const ouvert = (pg: Page): Promise<boolean> =>
      pg.evaluate(() => getComputedStyle(document.getElementById('cpChoix')!).display !== 'none');
    expect(await ouvert(A)).toBe(false);
    expect(await ouvert(P)).toBe(false);
    await comparer(P, A, 'menu-referme');
    expect(erreurs).toEqual([]);
  } finally {
    await Promise.all([P.context().close(), A.context().close()]);
  }
});

for (const theme of ['sombre', 'clair'] as const)
  test(`Peaufiner d’un Cercle, ouvert par sa barre, comme le prototype : en haut, puis défilé (700, 1400) — ${theme}`, async ({
    browser,
  }) => {
    const ls = { ...stockageCerclesIdentite(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' };
    const { P, A, erreurs } = await deuxPilotes(browser, ls);
    try {
      // la sonde (sur « … sombre ») : la carte MEMBRES 4 pt plus bas
      if (sonde('cercle-peauf-decale') && theme === 'sombre')
        await A.addStyleTag({ content: '#dpdCorps #npMemb{translate:0 4px}' });
      await ouvrirCercle(P, A, 'n1');
      await toucherDeux(P, A, '#dpdTog');
      await poser(P, A, 20);
      // ⚑ ÉCART NOMMÉ (C-349, Tom : « une mini indication pour remonter plier ») : le ▾ au bout de la ligne MEMBRES, que le prototype n'a pas — les
      // prénoms lui font place
      const signe = async (): Promise<Zone[]> =>
        (await A.evaluate(() => {
          const D = document.getElementById('device')!.getBoundingClientRect();
          const r = document.querySelector('#npMemb .np-lab')!.getBoundingClientRect();
          const m = document.getElementById('npMemb')!.getBoundingClientRect();
          const k = D.width / 390 || 1;
          return [
            [(r.right - D.left) / k + 2, (m.top - D.top) / k + 6, (m.right - r.right) / k - 8, m.height / k - 12],
          ];
        })) as Zone[];
      await comparer(P, A, `peauf-${theme}`, await signe());
      for (const y of [700, 1400]) {
        const p = await P.evaluate((y) => {
          const c = document.getElementById('dpdCorps')!;
          c.scrollTop = y;
          return c.scrollTop;
        }, y);
        const a = await A.evaluate((y) => {
          const c = document.getElementById('dpdCorps')!;
          c.scrollTop = y;
          return c.scrollTop;
        }, y);
        expect(a, `le défilement de Peaufiner (${String(y)})`).toBe(p);
        await poser(P, A, 4);
        await comparer(P, A, `peauf-${theme}-${String(y)}`, await signe());
      }
      expect(erreurs).toEqual([]);
    } finally {
      await Promise.all([P.context().close(), A.context().close()]);
    }
  });

/** les mots d'un Cercle (`promi_cercle_mots` du prototype) : un de Rachel, un de moi */
const MOTS = JSON.stringify({
  n1: [
    { t: 'On commence lundi ?', d: '2026-11-20T10:00:00.000Z', by: 'Rachel', vu: true },
    { t: 'Je prends le dessert', d: '2026-11-21T18:30:00.000Z', by: 'Tom', vu: true },
  ],
});
test('les mots d’un Cercle : le nombre sur « Un mot… », « Les Mots » au bout du fil, comme le prototype (C-248, C-261)', async ({
  browser,
}) => {
  const ls = { ...stockageCerclesIdentite(), promi_prenom: 'Tom', promi_cercle_mots: MOTS, promi_mots_v184: '1' };
  const { P, A, erreurs } = await deuxPilotes(browser, ls);
  try {
    // la sonde : « Les Mots » 6 pt plus haut (collé au fil)
    if (sonde('cercle-mots-colles'))
      await A.addStyleTag({ content: '#detailPoster #cm5Titre{translate:0 -6px!important}' });
    await ouvrirCercle(P, A, 'n1');
    await comparer(P, A, 'mots-repos');
    const [p, a] = await defiler(P, A, 5000);
    expect(a, 'le bout du défilement').toBe(p);
    await comparer(P, A, 'mots-bas');
    expect(erreurs).toEqual([]);
  } finally {
    await Promise.all([P.context().close(), A.context().close()]);
  }
});

test('« Un mot… » d’un Cercle : écrit, envoyé — la liste et le Fil comme le prototype (lot-V146-CERCLE-MOT, C-260)', async ({
  browser,
}) => {
  const ls = { ...stockageCerclesIdentite(), promi_prenom: 'Tom', promi_cercle_mots: MOTS, promi_mots_v184: '1' };
  const { P, A, erreurs } = await deuxPilotes(browser, ls);
  try {
    // la sonde : le mot d'un Cercle n'est pas écrit
    if (sonde('mot-cercle-perdu'))
      await A.evaluate(`(() => { const m = ${P_}.magasin; m.motCercle = () => undefined; })()`);
    await ouvrirCercle(P, A, 'n1');
    for (const pg of [P, A]) await pg.addStyleTag({ content: '#device input{caret-color:transparent!important}' });
    await toucherDeux(P, A, '#cm5Ligne');
    await poser(P, A, 3);
    for (const pg of [P, A]) await pg.keyboard.type('Bravo');
    await poser(P, A, 4);
    for (const pg of [P, A]) await pg.keyboard.press('Enter');
    await poser(P, A, 6);
    await comparer(P, A, 'mot-envoye');
    // la ligne du Fil
    const fil = (pg: Page, proto: boolean): Promise<string> =>
      proto ? pg.evaluate(`String(FEED[0] && FEED[0].text)`) : pg.evaluate(`String(${P_}.magasin.etat().fil[0].text)`);
    expect(await fil(A, false)).toBe(await fil(P, true));
    expect(await fil(A, false)).toContain('Marseille');
    expect(erreurs).toEqual([]);
  } finally {
    await Promise.all([P.context().close(), A.context().close()]);
  }
});

test('la fiche d’un Cercle à l’échelle 0,79 (330 × 714) : chaque cote en pt est celle de 390 × 844, et Peaufiner aussi (A3)', async ({
  browser,
}) => {
  // C-378 (15 déc. 2026, CI de c6edadd : rouge puis vert) — Peaufiner FERMÉ, ses cartes se bâtissent d'avance, à leur heure : lues à 900 ms fixes, elles
  // étaient là dans une fenêtre et pas encore dans l'autre. Fermé, on lit la fiche ; ouvert (ses cartes posées), la fiche et Peaufiner
  const COTES = (
    peauf: boolean,
  ): string => `(() => [...['dAura', 'dptQui', 'dptTitre', 'dptQuand', 'dpNueeFil', 'cm5Ligne', 'nfAdd'].map((id) => document.getElementById(id)),
      ...document.querySelectorAll('#dpNueeFil .nf-item')${peauf ? ", ...document.querySelectorAll('#dpdCorps .np-carte, #dpdCorps .np-murs')" : ''}]
      .map((e) => (e ? (e.id || e.className) + ':' + e.offsetTop.toFixed(1) + ',' + e.offsetHeight.toFixed(1) : '—')).join(' '))()`;
  const lire = async (vue: { width: number; height: number }): Promise<string[]> => {
    const pg = await (await browser.newContext({ viewport: vue, deviceScaleFactor: 3 })).newPage();
    try {
      await vraieApp(pg, { ...stockageCercles(), promi_prenom: 'Tom' });
      // la sonde : à l'échelle réduite, le fil posé 4 pt plus bas
      if (sonde('cercle-echelle') && vue.width < 390)
        await pg.addStyleTag({ content: '#detailPoster .fi-fil{top:calc(var(--x,0px) + 492px)!important}' });
      await pg.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
      await pg.waitForTimeout(900);
      const a = (await pg.evaluate(COTES(false))) as string;
      await pg.evaluate(() =>
        document.getElementById('dpdTog')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })),
      );
      await pg.evaluate(() =>
        document.getElementById('dpdTog')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })),
      );
      await pg.waitForFunction(() => !!document.getElementById('npMemb'), undefined, { timeout: 10000 });
      await pg.waitForTimeout(900);
      return [a, (await pg.evaluate(COTES(true))) as string];
    } finally {
      await pg.context().close();
    }
  };
  const [a, b] = await Promise.all([lire({ width: 390, height: 844 }), lire({ width: 330, height: 714 })]);
  expect(a[1], 'Peaufiner ouvert').toContain('npMemb');
  expect(b, 'à 0,79, les mêmes cotes en pt').toEqual(a);
});
