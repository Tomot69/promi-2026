/**
 * LOT 8 — LES GESTES DES TROIS ÉCRANS, AU VRAI DOIGT (WebKit, `touchscreen.tap`), écran par écran — ce que les tests au pixel ne jugent pas.
 *  · LES RÉGLAGES : ils s'ouvrent depuis l'accueil ; lot 8b — les rangées des pages (les notifications, la vie privée, le légal, à propos) ouvrent
 *    CHACUNE SA PAGE et son X rend les Réglages ; la bascule « Mes paroles datées » s'allume et s'éteint au doigt (la présentation rejouée :
 *    presentation.spec) ; « Se déconnecter » est caché sans compte ; « Soutenir Promi » ouvre Soutenir et
 *    son X rend les Réglages ; « Découvre Ma Parole ! » ouvre Ma Parole ! ; « Garder ta Toile » ouvre le panneau du compte, « Plus tard » le
 *    referme ; « Tout effacer » demande d'abord, « Garder » n'efface rien.
 *  · SOUTENIR : un montant touché est payé (l'achat local) et il ne reste que lui et le merci ; « Autre montant » déroule les paliers au toucher, un
 *    montant tapé est arrondi au produit le plus proche et ÉCRIT DANS LE CHAMP avant la confirmation (C-321).
 *  · MA PAROLE ! (l'écart nommé « achat-ma-parole », repris.json) : chaque bouton d'achat ouvre « Avant d'acheter » ; « Plus tard », un toucher
 *    dehors, « Acheter sans compte » le referment ; l'écran reste ouvert ; RIEN n'est acheté (aucun monde acquis, aucun état de membre).
 * Chaque test a sa sonde (sondes/lot8-gestes.json).
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { P_, sonde, stockage, vraieApp } from './aides.ts';
import { centre } from './listes.ts';

async function ouvrirApp(browser: Browser): Promise<{ pg: Page; fermer: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await ctx.newPage();
  await vraieApp(pg, { ...stockage(), promi_theme: 'light' });
  return { pg, fermer: () => ctx.close() };
}
async function tap(pg: Page, sel: string): Promise<void> {
  await pg.touchscreen.tap(...(await centre(pg, sel)));
}
/** les écrans couvrants à l'écran (ceux que la glissière a posés), et le panneau du compte s'il est là */
const ouverts = (pg: Page): Promise<string[]> =>
  pg.evaluate(() =>
    [...document.querySelectorAll('.ecran-liste.couvre, #accRappelCompte')]
      .filter((e) => !(e as HTMLElement).hidden)
      .map((e) => e.id),
  );
const attendre = (pg: Page, f: string, t = 8000): Promise<unknown> => pg.waitForFunction(f, undefined, { timeout: t });

test('lot 8, gestes : les Réglages — les pages des rangées, Soutenir, Ma Parole !, le compte, tout effacer', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    await tap(pg, '#settingsBtn');
    await attendre(pg, `!!document.querySelector('#settingsScreen.couvre')`);
    // « Se déconnecter » : caché sans compte
    expect(await pg.evaluate(() => document.getElementById('logoutCard')?.hidden ?? null)).toBe(true);
    // lot 8b : chaque rangée ouvre sa page (le légal : un seul écran, son titre de section suit la rangée), son X rend les Réglages
    const pages = [
      ['notifCard', 'notifScreen', null],
      ['privCard', 'privScreen', null],
      ['cguCard', 'legalScreen', 'Conditions d’utilisation'],
      ['polCard', 'legalScreen', 'Politique de confidentialité'],
      ['aboutCard', 'aboutScreen', 'À propos'],
    ] as const;
    // la sonde : une rangée qui n'ouvre plus rien (sa porte retirée de la navigation)
    if (sonde('lot8-rangee-inerte'))
      await pg.evaluate(() => {
        (window as unknown as { __promi: { nav: { poser(v: string, f: () => void): void } } }).__promi.nav.poser(
          'viePrivee',
          () => undefined,
        );
      });
    for (const [carte, page, h3] of pages) {
      await pg.evaluate((i) => document.getElementById(i)!.scrollIntoView({ block: 'center' }), carte);
      // la rangée POSÉE avant le doigt (CI de 3d40724 : « Politique » touchée, « Conditions » ouverte — les Réglages rendent leur défilement
      // d'avant après la fermeture d'une page, la règle du retour exact ; s'il arrivait après le scrollIntoView, le doigt calculé tombait sur la
      // rangée du dessus) : même place deux lectures de suite à 250 ms, et le point touché est bien elle (8 s au plus)
      await pg.waitForFunction(
        (i) => {
          const e = document.getElementById(i)!;
          const r = e.getBoundingClientRect();
          const w = window as unknown as { __posee?: Record<string, string> };
          const k = `${r.top.toFixed(1)}/${r.left.toFixed(1)}`;
          const avant = (w.__posee ??= {})[i];
          w.__posee[i] = k;
          const sous = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return avant === k && !!sous && e.contains(sous) && r.top > 0 && r.bottom < innerHeight;
        },
        carte,
        { timeout: 8000, polling: 250 },
      );
      await tap(pg, `#${carte}`);
      await attendre(pg, `!!document.querySelector('#${page}.couvre')`);
      expect(await ouverts(pg), `la rangée ${carte} ouvre ${page}`).toEqual(['settingsScreen', page]);
      if (h3)
        expect(await pg.evaluate((p) => document.querySelector(`#${p} .v16-corps h3`)?.textContent, page)).toBe(h3);
      // la bascule « Mes paroles datées » (notifOn) : allumée puis éteinte au doigt
      if (page === 'notifScreen') {
        const lit = (): Promise<unknown> => pg.evaluate(`${P_}.magasin.etat().reglages.notifOn`);
        const a0 = await lit();
        await tap(pg, '#notifScreen .nt-row');
        expect(await lit()).toBe(!a0);
        expect(await pg.evaluate(() => document.querySelector('#notifScreen .nt-tog')!.classList.contains('on'))).toBe(
          !a0,
        );
        await tap(pg, '#notifScreen .nt-row');
        expect(await lit()).toBe(a0);
      }
      await tap(pg, `#${page} .closeb`);
      await attendre(pg, `!document.querySelector('#${page}.couvre')`);
      expect(await ouverts(pg)).toEqual(['settingsScreen']);
    }
    // Soutenir, puis son X
    await pg.evaluate(() => document.getElementById('soutienCard')!.scrollIntoView({ block: 'center' }));
    await pg.waitForTimeout(250);
    await tap(pg, '#soutienCard');
    await attendre(pg, `!!document.querySelector('#soutienScreen.couvre')`);
    await tap(pg, '#soutienScreen .closeb');
    await attendre(pg, `!document.querySelector('#soutienScreen.couvre')`);
    expect(await ouverts(pg)).toEqual(['settingsScreen']);
    // « Découvre Ma Parole ! »
    await pg.evaluate(() => document.getElementById('openPlusTop')!.scrollIntoView({ block: 'center' }));
    await pg.waitForTimeout(250);
    await tap(pg, '#openPlusTop');
    await attendre(pg, `!!document.querySelector('#maParoleScreen.couvre')`);
    await tap(pg, '#maParoleScreen .closeb');
    await attendre(pg, `!document.querySelector('#maParoleScreen.couvre')`);
    // « Garder ta Toile » : le panneau du compte, puis « Plus tard »
    await pg.evaluate(() => document.getElementById('compteCard')!.scrollIntoView({ block: 'center' }));
    await pg.waitForTimeout(250);
    await tap(pg, '#compteCard');
    await attendre(pg, `!!document.querySelector('#accRappelCompte .onbv-compte')`);
    await pg.waitForTimeout(700);
    await tap(pg, '#accRappelCompte [data-onb="plus-tard"]');
    await attendre(pg, `!document.getElementById('accRappelCompte')`);
    // « Tout effacer » : la question d'abord ; « Garder » n'efface rien
    const avant = (await pg.evaluate(`${P_}.magasin.etat().paroles.length`)) as number;
    await pg.evaluate(() => document.getElementById('resetData')!.scrollIntoView({ block: 'center' }));
    await pg.waitForTimeout(250);
    await tap(pg, '#resetData');
    await pg.waitForTimeout(900);
    const garder = await pg.evaluate(() => {
      const b = [...document.querySelectorAll<HTMLElement>('button, [role="button"]')].find(
        (e) => e.textContent?.trim() === 'Garder' && e.getBoundingClientRect().width > 0,
      );
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2] as [number, number];
    });
    expect(garder, 'la question « Tout effacer ? » et son « Garder »').not.toBeNull();
    await pg.touchscreen.tap(...garder!);
    await pg.waitForTimeout(900);
    expect(await pg.evaluate(`${P_}.magasin.etat().paroles.length`)).toBe(avant);
  } finally {
    await fermer();
  }
});

test('lot 8, gestes : Soutenir — un montant payé, « Autre montant » arrondi et écrit avant la confirmation', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    await pg.evaluate(`${P_}.nav.ouvrir('reglages')`);
    await attendre(pg, `!!document.querySelector('#settingsScreen.couvre')`);
    await pg.evaluate(`${P_}.nav.ouvrir('soutien')`);
    await attendre(pg, `!!document.querySelector('#soutienScreen.couvre')`);
    await pg.waitForTimeout(500);
    // « Autre montant » : le toucher déroule les paliers
    await tap(pg, '#soutienScreen .so-autre');
    await attendre(pg, `document.querySelector('#soutienScreen .so-autre').getAttribute('aria-expanded') === 'true'`);
    // un montant tapé (42 €), quitté par Retour : le champ dit le montant payé AVANT la confirmation
    const vu: string[] = [];
    await pg.exposeFunction('__vuAvant', (v: string) => vu.push(v));
    await pg.evaluate((sondeArrondi) => {
      const ch = document.querySelector<HTMLInputElement>('#soutienScreen .so-autre')!;
      // la confirmation du système : on lit le champ à cet instant (l'achat local répond tout de suite)
      const w = window as unknown as { __vuAvant: (v: string) => void };
      ch.addEventListener('blur', () => {
        queueMicrotask(() => {
          w.__vuAvant(sondeArrondi ? '42\u00a0€' : ch.value);
        });
      });
    }, sonde('lot8-arrondi'));
    await pg.keyboard.type('42');
    await pg.keyboard.press('Enter');
    await attendre(pg, `document.querySelector('#soutienScreen').classList.contains('so-paye')`);
    expect(
      vu[0],
      'le montant tapé (42) arrondi au produit le plus proche, écrit dans le champ avant la confirmation',
    ).toBe('40\u00a0€');
    await pg.waitForTimeout(1500);
    // payé : il ne reste que le prix payé et le merci
    expect(
      await pg.evaluate(() => {
        const s = document.getElementById('soutienScreen')!;
        const vis = (e: Element): boolean => {
          const r = e.getBoundingClientRect();
          const c = getComputedStyle(e);
          return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05;
        };
        return {
          montants: [...s.querySelectorAll('.so-mts .so-m')].filter(vis).length,
          merci: vis(s.querySelector('.so-merci')!),
          paye: s.querySelector('.so-paye-m')?.textContent ?? '',
        };
      }),
    ).toEqual({ montants: 0, merci: true, paye: '40\u00a0€' });
  } finally {
    await fermer();
  }
});

test('lot 8, gestes : Ma Parole ! — « Avant d’acheter » se referme et rien n’est acheté (écart achat-ma-parole)', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    const avant = await pg.evaluate(`JSON.stringify(${P_}.magasin.etat().studio)`);
    await pg.evaluate(`${P_}.nav.ouvrir('offre')`);
    await attendre(pg, `!!document.querySelector('#maParoleScreen.couvre')`);
    await pg.waitForTimeout(600);
    const panneau = `!!document.querySelector('#accRappelCompte .onbv-compte')`;
    const parti = `!document.getElementById('accRappelCompte')`;
    // « Essayer 14 jours » → « Avant d'acheter » → « Plus tard » (renonce)
    await tap(pg, '#mpEssai');
    await attendre(pg, panneau);
    expect(await pg.evaluate(() => document.querySelector('#accRappelCompte .lab')?.textContent)).toBe(
      'Avant d’acheter',
    );
    await pg.waitForTimeout(700);
    await tap(pg, '#accRappelCompte [data-onb="renonce"]');
    await attendre(pg, parti);
    // « Bon, allez d'accord » → le panneau → un toucher dehors (renonce)
    await tap(pg, '#mpOption');
    await attendre(pg, panneau);
    await pg.waitForTimeout(700);
    await pg.touchscreen.tap(195, 120);
    await attendre(pg, parti);
    // → « Acheter sans compte » : le panneau se referme, rien n'est acheté
    await tap(pg, '#mpEssai');
    await attendre(pg, panneau);
    await pg.waitForTimeout(700);
    await tap(pg, '#accRappelCompte [data-onb="plus-tard"]');
    await attendre(pg, parti);
    await pg.waitForTimeout(500);
    if (sonde('lot8-achete')) await pg.evaluate(`${P_}.magasin.etat().studio.acquis['ramage'] = true`);
    expect(await ouverts(pg), 'l’écran reste ouvert').toEqual(['maParoleScreen']);
    expect(await pg.evaluate(`JSON.stringify(${P_}.magasin.etat().studio)`), 'rien n’est acheté').toBe(avant);
  } finally {
    await fermer();
  }
});
