/**
 * LOT 7a, ÉTAPE 1 — LE STUDIO (SPEC-ECRANS §12 ; le prototype : `buildStudio`, lot-STUDIO-PLATEAUX). Ce que les socles ne jugent pas (ils comparent le
 * Studio ouvert au prototype, nœud par nœud, ECRANS_PORTES : « Studio », « Studio, monde de Ma Parole ! ») : les GESTES et ce qu'ils font.
 *  · il s'ouvre depuis la barre, au vrai doigt ; son X le ferme ;
 *  · un glissé horizontal change de monde (34 pt pendant le geste, 30 au lever — en dessous, rien), et la Toile de l'accueil le prend ; un monde
 *    de Ma Parole ! se montre flou, ses tons flous, l'adoption posée dessus, et l'accueil ne le prend pas ;
 *  · le choix est gardé au rechargement ;
 *  · Sombre / Clair et Avec / Sans texte agissent (l'appareil, le magasin, le mot de la paire) ;
 *  · l'invite « ‹ glisse pour changer de monde › » meurt au premier toucher, les barrettes prennent sa ligne ;
 *  · l'aperçu vivant dessine tant que le Studio est ouvert, et plus une image une fois fermé.
 * Chaque test a sa sonde (sondes/studio.json).
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { P_, sonde, stockage, vraieApp } from './aides.ts';
import { centre } from './listes.ts';

const ETAT = `${P_}.studio().etat()`;

async function ouvrirApp(
  browser: Browser,
  o: { theme?: 'clair' | 'sombre'; invite?: boolean } = {},
): Promise<{ pg: Page; fermer: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await ctx.newPage();
  const ls: Record<string, string> = {
    ...stockage(),
    promi_theme: (o.theme ?? 'clair') === 'clair' ? 'light' : 'dark',
  };
  if (o.invite === false) ls['promi_studio_glisse'] = '1';
  else delete ls['promi_studio_glisse'];
  await vraieApp(pg, ls);
  // les images de l'aperçu, comptées à la porte du moteur
  await pg.evaluate(() => {
    const w = window as unknown as { __apercu: number; Toile: { apercuImage: (...a: unknown[]) => unknown } };
    w.__apercu = 0;
    const f = w.Toile.apercuImage;
    w.Toile.apercuImage = function (...a: unknown[]) {
      w.__apercu++;
      return f.apply(this, a);
    };
  });
  return { pg, fermer: () => ctx.close() };
}
/** toucher au vrai doigt (WebKit : `touchscreen.tap`) le centre d'un élément */
async function tap(pg: Page, sel: string): Promise<void> {
  await pg.touchscreen.tap(...(await centre(pg, sel)));
}
async function ouvrirStudio(pg: Page): Promise<void> {
  await tap(pg, '#studioBtn');
  await pg.waitForFunction(() => !!document.querySelector('#studioScreen.couvre'), undefined, { timeout: 20000 });
  await pg.waitForTimeout(300);
}
/** un glissé horizontal de `dx` pt, à la hauteur `y`, en dix pas */
async function glisser(pg: Page, dx: number, y = 300, x0 = 260): Promise<void> {
  await pg.mouse.move(x0, y);
  await pg.mouse.down();
  for (let k = 1; k <= 10; k++) await pg.mouse.move(x0 + (dx * k) / 10, y);
  await pg.mouse.up();
  await pg.waitForTimeout(400);
}
const monde = async (pg: Page): Promise<{ studio: string; accueil: string; magasin: string; verrou: boolean }> =>
  (await pg.evaluate(`(() => { const P = ${P_}; const s = P.studio().etat();
    return { studio: s.monde, accueil: P.facade.mondeCourant().m, magasin: P.magasin.etat().studio.monde, verrou: s.verrou }; })()`)) as {
    studio: string;
    accueil: string;
    magasin: string;
    verrou: boolean;
  };

test('le Studio s’ouvre depuis la barre au vrai doigt, et son X le ferme', async ({ browser }) => {
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    if (sonde('studio-porte'))
      await pg.evaluate(() => {
        for (const t of ['pointerdown', 'pointerup', 'click'])
          window.addEventListener(
            t,
            (ev) => {
              if ((ev.target as Element | null)?.closest('#studioBtn')) ev.stopImmediatePropagation();
            },
            true,
          );
      });
    await ouvrirStudio(pg);
    expect(await pg.evaluate(`${P_}.studio().ouvert()`)).toBe(true);
    // le moteur ne peint plus la Toile de l'accueil sous le Studio (`frame` saute tant qu'il porte `.show`)
    expect(await pg.evaluate(() => document.getElementById('studioScreen')!.classList.contains('show'))).toBe(true);
    if (sonde('studio-x'))
      await pg.evaluate(() => {
        for (const t of ['pointerdown', 'pointerup'])
          window.addEventListener(
            t,
            (ev) => {
              if ((ev.target as Element | null)?.closest('#studioScreen .closeb')) ev.stopImmediatePropagation();
            },
            true,
          );
      });
    await tap(pg, '#studioScreen .closeb');
    await pg.waitForTimeout(600);
    expect(await pg.evaluate(`${P_}.studio().ouvert()`), 'le X ferme le Studio').toBe(false);
    expect(await pg.evaluate(() => document.getElementById('studioScreen')!.hidden)).toBe(true);
    expect(await pg.evaluate(() => document.getElementById('studioScreen')!.classList.contains('show'))).toBe(false);
  } finally {
    await fermer();
  }
});

test('un glissé change de monde, la Toile de l’accueil le prend ; un monde de Ma Parole ! se montre flou, l’accueil ne le prend pas', async ({
  browser,
}) => {
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    if (sonde('studio-accueil')) await pg.evaluate(`${P_}.magasin.choisirMonde = () => {}`);
    await ouvrirStudio(pg);
    const m0 = await monde(pg);
    const ordre = (await pg.evaluate(() =>
      [...document.querySelectorAll('#stpDots .stp-dot')].map((d) => d.getAttribute('data-w')),
    )) as string[];
    const i0 = ordre.indexOf(m0.studio);
    // sous le seuil (25 pt) : rien
    await glisser(pg, -25);
    expect((await monde(pg)).studio, '25 pt ne changent pas de monde').toBe(m0.studio);
    // vers la gauche : le monde suivant, sur la Toile du Studio et sur celle de l'accueil
    await glisser(pg, -120);
    const m1 = await monde(pg);
    expect(m1.studio).toBe(ordre[(i0 + 1) % ordre.length]);
    expect(m1.verrou).toBe(false);
    expect(m1.accueil, 'la Toile de l’accueil prend le monde').toBe(m1.studio);
    expect(m1.magasin).toBe(m1.studio);
    expect(await pg.evaluate(() => document.querySelector('#stpNom .stp-m')!.textContent)).not.toBe('');
    // sur le plateau du bas aussi (le prototype : seul le X arrête le glissé), vers la droite : le monde d'avant
    await glisser(pg, 120, 760);
    expect((await monde(pg)).studio).toBe(m0.studio);
    // un monde de Ma Parole ! (Ramage, par sa barrette)
    await pg.evaluate(() => (document.querySelector('#stpDots .stp-dot[data-w="ramage"]') as HTMLElement).click());
    await pg.waitForTimeout(400);
    const m2 = await monde(pg);
    expect(m2.studio).toBe('ramage');
    expect(m2.verrou).toBe(true);
    expect(m2.accueil, 'l’accueil ne prend pas un monde non acquis').toBe(m0.studio);
    const mur = await pg.evaluate(() => ({
      flou: getComputedStyle(document.getElementById('stBg')!).filter,
      tons: getComputedStyle(document.getElementById('stpTons')!).filter,
      vue: getComputedStyle(document.getElementById('stpVue')!).filter,
      prix: document.getElementById('stBuyTx')!.textContent,
      vu: getComputedStyle(document.getElementById('stLockBuy')!).display,
    }));
    expect(mur).toEqual({
      flou: 'blur(1.4px)',
      tons: 'blur(2.4px)',
      vue: 'none',
      prix: 'Adopte ce design pour 6 €',
      vu: 'flex',
    });
    // Houle : 4 €
    await pg.evaluate(() => (document.querySelector('#stpDots .stp-dot[data-w="sillons"]') as HTMLElement).click());
    await pg.waitForTimeout(300);
    expect(await pg.evaluate(() => document.getElementById('stBuyTx')!.textContent)).toBe('Adopte ce design pour 4 €');
  } finally {
    await fermer();
  }
});

test('le monde choisi au Studio est gardé au rechargement', async ({ browser }) => {
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    await ouvrirStudio(pg);
    if (sonde('studio-oubli'))
      await pg.evaluate(() => {
        Storage.prototype.setItem = function () {};
      });
    await glisser(pg, -120);
    const m1 = await monde(pg);
    // un dernier toucher, et le Studio refermé, puis l'app relancée sur son propre stockage (sans rien importer)
    await tap(pg, '#studioScreen .closeb');
    await pg.waitForTimeout(500);
    await pg.reload();
    await pg.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
    await pg.evaluate(`${P_}.demarrer()`);
    await pg.waitForTimeout(1500);
    expect(await pg.evaluate(`${P_}.magasin.etat().studio.monde`)).toBe(m1.studio);
    expect(await pg.evaluate(`${P_}.facade.mondeCourant().m`)).toBe(m1.studio);
    await ouvrirStudio(pg);
    expect((await monde(pg)).studio).toBe(m1.studio);
  } finally {
    await fermer();
  }
});

test('Sombre / Clair et Avec / Sans texte agissent : l’appareil, le magasin, le mot de la paire', async ({
  browser,
}) => {
  const { pg, fermer } = await ouvrirApp(browser, { theme: 'clair' });
  try {
    if (sonde('studio-disques'))
      await pg.evaluate(() => {
        for (const t of ['pointerdown', 'pointerup'])
          window.addEventListener(
            t,
            (ev) => {
              if ((ev.target as Element | null)?.closest('.stp-d')) ev.stopImmediatePropagation();
            },
            true,
          );
      });
    await ouvrirStudio(pg);
    const lire = (): Promise<unknown> =>
      pg.evaluate(`(() => ({ clair: document.getElementById('device').classList.contains('light'),
        theme: ${P_}.magasin.etat().reglages.theme, labels: ${P_}.magasin.etat().reglages.labels,
        mots: [...document.querySelectorAll('#stpLab .stp-l')].map((e) => e.textContent),
        on: [...document.querySelectorAll('#stpVue .stp-d')].map((e) => e.classList.contains('on')) }))()`);
    expect(await lire()).toEqual({
      clair: true,
      theme: 'clair',
      labels: true,
      mots: ['clair', 'avec texte'],
      on: [false, true, true, false],
    });
    await tap(pg, '#stpVue .stp-d.stp-sombre');
    await pg.waitForTimeout(300);
    await tap(pg, '#stpVue .stp-d.stp-sans');
    await pg.waitForTimeout(300);
    expect(await lire()).toEqual({
      clair: false,
      theme: 'sombre',
      labels: false,
      mots: ['sombre', 'sans texte'],
      on: [true, false, false, true],
    });
    await tap(pg, '#stpVue .stp-d.stp-clair');
    await pg.waitForTimeout(300);
    await tap(pg, '#stpVue .stp-d.stp-avec');
    await pg.waitForTimeout(300);
    expect(((await lire()) as { mots: string[] }).mots).toEqual(['clair', 'avec texte']);
  } finally {
    await fermer();
  }
});

test('l’invite « glisse pour changer de monde » meurt au premier toucher, les barrettes prennent sa ligne', async ({
  browser,
}) => {
  const { pg, fermer } = await ouvrirApp(browser, { invite: true });
  try {
    await ouvrirStudio(pg);
    const lire = (): Promise<unknown> =>
      pg.evaluate(`(() => ({ invite: getComputedStyle(document.getElementById('stpInv')).display,
        texte: document.getElementById('stpInv').textContent,
        barrettes: getComputedStyle(document.getElementById('stpDots')).visibility,
        cle: ${P_}.magasin.etat().autres['promi_studio_glisse'] ?? null }))()`);
    expect(await lire()).toEqual({
      invite: 'block',
      texte: '‹glisse pour changer de monde›',
      barrettes: 'hidden',
      cle: null,
    });
    if (sonde('studio-invite')) await pg.evaluate(`${P_}.magasin.studioInviteFaite = () => {}`);
    await tap(pg, '#stpNom');
    await pg.waitForTimeout(300);
    expect(await lire()).toEqual({
      invite: 'none',
      texte: '‹glisse pour changer de monde›',
      barrettes: 'visible',
      cle: '1',
    });
  } finally {
    await fermer();
  }
});

test('l’aperçu vivant dessine tant que le Studio est ouvert, et plus une image une fois fermé', async ({ browser }) => {
  const { pg, fermer } = await ouvrirApp(browser);
  try {
    await ouvrirStudio(pg);
    const n = (): Promise<number> => pg.evaluate(() => (window as unknown as { __apercu: number }).__apercu);
    const a = await n();
    await pg.waitForTimeout(800);
    expect((await n()) - a, 'l’aperçu dessine').toBeGreaterThan(10);
    expect(await pg.evaluate(`${ETAT}.vit`)).toBe(true);
    await tap(pg, '#studioScreen .closeb');
    await pg.waitForTimeout(200);
    if (sonde('studio-apercu-vif'))
      await pg.evaluate(() => {
        const T = (window as unknown as { Toile: { apercuImage(c: unknown): unknown } }).Toile;
        const c = document.getElementById('stBg');
        const f = (): void => {
          T.apercuImage(c);
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
    const b = await n();
    await pg.waitForTimeout(1500);
    expect((await n()) - b, 'plus une image une fois fermé').toBe(0);
    expect(await pg.evaluate(`${ETAT}.vit`)).toBe(false);
    // rouvert : il repart
    await ouvrirStudio(pg);
    const c = await n();
    await pg.waitForTimeout(800);
    expect((await n()) - c).toBeGreaterThan(10);
    // l'onglet caché : il s'arrête
    await pg.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await pg.waitForTimeout(200);
    const d = await n();
    await pg.waitForTimeout(800);
    expect((await n()) - d, 'onglet caché : plus une image').toBe(0);
  } finally {
    await fermer();
  }
});
