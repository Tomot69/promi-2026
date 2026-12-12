/**
 * LOT 7a, ÉTAPE 1 — LE STUDIO (SPEC-ECRANS §12 ; le prototype : `buildStudio`, lot-STUDIO-PLATEAUX). Ce que les socles ne jugent pas (ils comparent le
 * Studio ouvert au prototype, nœud par nœud, ECRANS_PORTES : « Studio », « Studio, monde de Ma Parole ! ») : les GESTES et ce qu'ils font.
 *  · il s'ouvre depuis la barre, au vrai doigt ; son X le ferme ;
 *  · un glissé horizontal change de monde (34 pt pendant le geste, 30 au lever — en dessous, rien), et la Toile de l'accueil le prend ; un monde
 *    de Ma Parole ! se montre flou, ses tons flous, l'adoption posée dessus, et l'accueil ne le prend pas ;
 *  · le choix est gardé au rechargement ;
 *  · Sombre / Clair et Avec / Sans texte agissent (l'appareil, le magasin, le mot de la paire) ;
 *  · l'invite « ‹ glisse pour changer de monde › » meurt au premier toucher, les barrettes prennent sa ligne ;
 *  · l'aperçu vivant dessine tant que le Studio est ouvert, et plus une image une fois fermé ;
 *  · AU REPOS, COMME LE PROTOTYPE (les exceptions `horsAppareil` et `reposAuPixel` : les socles ne le comparent pas nœud à nœud) — le plateau du
 *    haut et le panneau du bas au pixel (au plus 0,5 % au-delà de 24 niveaux), le nom du monde texte par texte (police, taille, couleur, place à
 *    0,5 pt), clair et sombre, sur le monde de la Toile et sur un monde de Ma Parole !.
 * Chaque test a sa sonde (sondes/studio.json).
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { P_, sonde, stockage, vraieApp, prototype, STUDIO, STUDIO_MUR, type EcranPorte } from './aides.ts';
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

/**
 * C-368 (Tom, 10 déc. : « que Ramage se déclenche direct » ; puis : « reprends le même mouvement qu'avant »). Le mouvement de Ramage au Studio est
 * celui du prototype (la plume arrive d'un coup, grande ou petite, v127). Ce qui est corrigé : le `anime()` du prototype remet le drapeau « vivant »
 * de l'aperçu à CHAQUE reprise ; l'app ne le posait qu'au semis — un aperçu arrêté une fois ne retrouvait plus la préparation de Ramage et la
 * première plume partait 1,4 à 1,9 s après l'arrivée. Le Studio ouvert sur un autre monde (Ramage s'y prépare), on passe à Ramage : la première
 * plume part en moins de 800 ms (prototype : 85 à 105 ms).
 */
test('Ramage part dès l’arrivée au Studio (C-368)', async ({ browser }) => {
  test.setTimeout(120_000);
  const { pg, fermer } = await ouvrirApp(browser, { invite: false });
  try {
    if (sonde('studio-ramage-tard')) await pg.evaluate(`${P_}.facade.apercuReprendre = () => {}`);
    await ouvrirStudio(pg);
    // l'arrivée de Ramage se prépare dans le temps qui reste à chaque image : on attend qu'elle soit prête (sous charge, plus de 5 s)
    await pg.waitForFunction(
      () => {
        const f = (
          document.getElementById('stBg') as unknown as {
            __fam?: Record<string, { prep?: Record<string, unknown> } | null>;
          }
        ).__fam;
        return (
          !!f && Object.values(f).some((c) => !!c?.prep && Object.keys(c.prep).some((k) => k.startsWith('ramage|')))
        );
      },
      undefined,
      { timeout: 40000 },
    );
    // l'aperçu arrêté puis repris (l'onglet caché, puis remontré — comme l'écran couvert à l'ouverture) : la reprise que le prototype refait
    const cache = (h: boolean): Promise<void> =>
      pg.evaluate((x) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => x });
        document.dispatchEvent(new Event('visibilitychange'));
      }, h);
    await cache(true);
    await pg.waitForTimeout(300);
    await cache(false);
    await pg.waitForTimeout(1000);
    const prem = (await pg.evaluate(() => {
      return new Promise((ok) => {
        (document.querySelector('#stpDots .stp-dot[data-w="ramage"]') as HTMLElement).click();
        const t0 = performance.now();
        const pas = (): void => {
          const now = performance.now() - t0;
          if ((window as unknown as { _ramBouge?: boolean })._ramBouge) ok(Math.round(now));
          else if (now < 6000) requestAnimationFrame(pas);
          else ok(-1);
        };
        requestAnimationFrame(pas);
      });
    })) as number;
    console.log('C-368 première plume', prem, 'ms');
    expect(prem, 'la première plume part').toBeGreaterThanOrEqual(0);
    expect(prem, 'la première plume part vite').toBeLessThan(800);
  } finally {
    await fermer();
  }
});

/**
 * C-368 suite (Tom, 11 déc. : « Ramage ne se lance pas, saccade ultra ») — LES NOMS DES MONDES PRÉPARÉS D'AVANCE (le prototype, v203, C-272/C-273).
 * Au glissement, le nom du monde se détrace puis le nouveau se trace ; l'app calculait leurs lettres à ce moment-là (la minuterie `tour` du tracé :
 * des images de 40 à 170 ms au banc à l'arrivée sur Ramage). Le Studio ouvert, chaque nom se prépare à sa place : arrivé sur Ramage, ses lettres sont
 * déjà dans le cache du tracé — au plus quatre lettres se calculent pendant l'arrivée (celles du nom qui part, s'il n'était pas préparé). Avant : 17.
 */
test('les noms des mondes se préparent au Studio : l’arrivée sur Ramage ne calcule plus ses lettres (C-368)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { pg, fermer } = await ouvrirApp(browser, { invite: false });
  try {
    if (sonde('studio-noms-froids'))
      await pg.evaluate(() => {
        const T = (window as unknown as { TraceLettres: { trace: (...a: unknown[]) => unknown } }).TraceLettres;
        const f = T.trace;
        T.trace = function (this: unknown, ...a: unknown[]) {
          const o = a[2] as { preparer?: boolean } | undefined;
          if (o?.preparer) return { fin: Promise.resolve({ interrompu: false }), stop() {} };
          return f.apply(this, a);
        };
      });
    await ouvrirStudio(pg);
    const cles = (): Promise<string[]> =>
      pg.evaluate(() => Object.keys((window as unknown as { TraceLettres: { _cache: object } }).TraceLettres._cache));
    // la préparation finie (le cache du tracé ne grandit plus depuis 1,5 s, aucune copie cachée) — sous la sonde, tout de suite
    let n0 = -1;
    for (let k = 0; k < 40; k++) {
      await pg.waitForTimeout(750);
      const n = (await cles()).length;
      const copie = await pg.evaluate(() => !!document.querySelector('.stp-nom-prep'));
      if (n === n0 && !copie && k >= 2) break;
      n0 = n;
    }
    const avant = new Set(await cles());
    await pg.evaluate(() => {
      (document.querySelector('#stpDots .stp-dot[data-w="ramage"]') as HTMLElement).click();
    });
    await pg.waitForFunction(() => document.querySelector('#stpNom .stp-m')?.textContent === 'Ramage');
    await pg.waitForTimeout(2500);
    const neuves = (await cles()).filter((k) => !avant.has(k));
    console.log('C-368 lettres calculées à l’arrivée sur Ramage', neuves.length);
    expect(neuves.length, 'les lettres du nom sont déjà prêtes').toBeLessThanOrEqual(4);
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

/** ce qu'un écran du Studio montre au repos : ses deux plateaux en image, et chaque texte du nom du monde */
async function repos(pg: Page): Promise<{ haut: PNG; bas: PNG; textes: string[] }> {
  const clip = async (sel: string): Promise<PNG> => PNG.sync.read(await pg.locator(sel).screenshot());
  const textes = (await pg.evaluate(() => {
    const d = document.getElementById('device')!.getBoundingClientRect();
    const k = d.width / 390;
    const r1 = (x: number): number => Math.round(x * 2) / 2;
    return [...document.querySelectorAll('#stpNom *')]
      .filter((e) => e.children.length === 0 && (e.textContent ?? '').trim() && e.getClientRects().length)
      .map((e) => {
        const c = getComputedStyle(e);
        const q = e.getBoundingClientRect();
        return [
          e.textContent!.trim(),
          c.fontFamily.split(',')[0],
          c.fontSize,
          c.color,
          r1((q.left - d.left) / k),
          r1((q.top - d.top) / k),
        ].join(' · ');
      });
  })) as string[];
  return { haut: await clip('#stpHaut'), bas: await clip('#stpBas'), textes };
}
/**
 * la part des pixels écartés de plus de 24 niveaux sur un canal (−1 : tailles différentes), DANS la forme du plateau seulement : un rectangle aux
 * coins arrondis (rayon 30 pt, la moitié de la hauteur au plus), moins les 2 px de son bord extérieur — hors de lui, la capture montre la Toile
 * vivante, qui n'est pas la même des deux côtés (la matière est exceptée), et le bord se lisse sur elle
 */
function part(a: PNG, b: PNG): number {
  if (a.width !== b.width || a.height !== b.height) return -1;
  const W = a.width;
  const H = a.height;
  const r = Math.min(30 * 2, H / 2);
  const dedans = (x: number, y: number): boolean => {
    const cx = Math.min(Math.max(x + 0.5, r), W - r);
    const cy = Math.min(Math.max(y + 0.5, r), H - r);
    return Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r - 2;
  };
  let n = 0;
  let t = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!dedans(x, y)) continue;
      t++;
      const i = (y * W + x) * 4;
      if ([0, 1, 2].some((c) => Math.abs(a.data[i + c]! - b.data[i + c]!) > 24)) n++;
    }
  return n / t;
}
for (const theme of ['clair', 'sombre'] as const)
  for (const [nom, E] of [
    ['monde de la Toile', STUDIO],
    ['monde de Ma Parole !', STUDIO_MUR],
  ] as [string, EcranPorte][])
    test(`au repos, comme le prototype : le plateau, le panneau, le nom du monde — ${nom}, ${theme}`, async ({
      browser,
    }) => {
      test.setTimeout(240_000);
      const ls = { ...stockage(), promi_theme: theme === 'clair' ? 'light' : 'dark', promi_studio_glisse: '1' };
      const cA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
      const A = await cA.newPage();
      await vraieApp(A, ls);
      await E.ouvrir(A);
      // la sonde : le titre du plateau à une autre taille
      if (sonde('studio-repos')) await A.addStyleTag({ content: '#stpHaut .stp-t{font-size:24px!important}' });
      const cP = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 });
      const P = await cP.newPage();
      await prototype(P, ls);
      await E.prototype(P);
      const a = await repos(A);
      const p = await repos(P);
      await cA.close();
      await cP.close();
      const d = join(import.meta.dirname, 'resultats', 'studio-repos');
      mkdirSync(d, { recursive: true });
      for (const [k, x, y] of [
        ['haut', a.haut, p.haut],
        ['bas', a.bas, p.bas],
      ] as const) {
        const f = `${nom}-${theme}-${k}`.replace(/[^\wÀ-ÿ]+/g, '-');
        writeFileSync(join(d, `${f}-app.png`), PNG.sync.write(x));
        writeFileSync(join(d, `${f}-prototype.png`), PNG.sync.write(y));
      }
      console.log(`${nom}, ${theme} : haut ${part(a.haut, p.haut).toFixed(4)}, bas ${part(a.bas, p.bas).toFixed(4)}`);
      expect(part(a.haut, p.haut), 'le plateau du haut au pixel').toBeGreaterThanOrEqual(0);
      expect(part(a.haut, p.haut), 'le plateau du haut au pixel').toBeLessThanOrEqual(0.005);
      expect(part(a.bas, p.bas), 'le panneau du bas au pixel').toBeGreaterThanOrEqual(0);
      expect(part(a.bas, p.bas), 'le panneau du bas au pixel').toBeLessThanOrEqual(0.005);
      expect(a.textes, 'le nom du monde, texte par texte').toEqual(p.textes);
    });

/**
 * C-373 (Tom, 12 déc. : « une espèce de cercle de lumière qui découvre la Toile : à supprimer, jamais je n'ai demandé ça »). Ce cercle était le film de
 * la pousse (v90 : le plumage d'une plume neuve recalculé dans un disque qui grandit), rallumé au Studio par C-368 ; il est annulé. Ramage au Studio
 * est celui du prototype (v127, C-009) : chaque plume arrive en UNE image, grande ou petite. Le juge filme l'aperçu à chaque image pendant 12 s sur
 * Ramage (réduit à 1/8, l'écart lu en pixels qui changent de plus de 24 niveaux) : au moins une plume arrive, et aucun changement ne s'étale sur plus
 * de 2 images de suite (le film : une quarantaine). Sonde : le film rallumé.
 */
test('Ramage au Studio : aucun cercle, chaque plume arrive en une image (C-373)', async ({ browser }) => {
  test.setTimeout(120_000);
  const { pg, fermer } = await ouvrirApp(browser, { invite: false });
  try {
    if (sonde('studio-ramage-cercle'))
      await pg.evaluate(() => ((window as unknown as { _ramFilmOff: boolean })._ramFilmOff = false));
    await ouvrirStudio(pg);
    await pg.waitForTimeout(1500);
    const suites = (await pg.evaluate(() => {
      return new Promise((ok) => {
        (document.querySelector('#stpDots .stp-dot[data-w="ramage"]') as HTMLElement).click();
        const bg = document.getElementById('stBg') as HTMLCanvasElement;
        const pt = document.createElement('canvas');
        const W = Math.max(1, Math.round(bg.width / 8));
        const H = Math.max(1, Math.round(bg.height / 8));
        pt.width = W;
        pt.height = H;
        const g = pt.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
        let prec: Uint8ClampedArray | null = null;
        let suite = 0;
        const runs: number[] = [];
        const t0 = performance.now();
        const pas = (): void => {
          g.clearRect(0, 0, W, H);
          g.drawImage(bg, 0, 0, W, H);
          const d = g.getImageData(0, 0, W, H).data;
          if (prec) {
            let n = 0;
            for (let i = 0; i < d.length; i += 4)
              if (
                Math.abs((d[i] ?? 0) - (prec[i] ?? 0)) +
                  Math.abs((d[i + 1] ?? 0) - (prec[i + 1] ?? 0)) +
                  Math.abs((d[i + 2] ?? 0) - (prec[i + 2] ?? 0)) >
                24
              )
                n++;
            if (n / (W * H) > 0.003) suite++;
            else if (suite) {
              runs.push(suite);
              suite = 0;
            }
          }
          prec = d;
          if (performance.now() - t0 < 12000) requestAnimationFrame(pas);
          else {
            if (suite) runs.push(suite);
            ok(runs);
          }
        };
        requestAnimationFrame(pas);
      });
    })) as number[];
    // la première suite est l'arrivée sur Ramage elle-même (le glissement du monde) : elle n'est pas une plume
    const plumes = suites.slice(1);
    console.log('C-373 suites d’images qui changent', JSON.stringify(suites));
    expect(plumes.length, 'au moins une plume arrive').toBeGreaterThan(0);
    expect(Math.max(...plumes), 'aucune plume ne pousse en cercle : chacune arrive en une image').toBeLessThanOrEqual(
      2,
    );
  } finally {
    await fermer();
  }
});

/**
 * C-374 (Tom, 12 déc. : « on y est presque, il y a un quart de seconde de latence de trop, vs les autres designs qui se lancent tout de suite »). Le
 * Studio de ce banc s'ouvre sur Touffe ; Ramage est de l'autre famille de semis. Sa composition, préparée d'avance, n'était pas marquée vivante : au
 * changement de monde le moteur la repeignait en entier d'un bloc (`Toile.repaint`, 213 ms au banc), puis attendait l'image suivante. Aujourd'hui elle
 * passe par l'image de l'aperçu vivant, comme les autres mondes : le changement de monde ne repeint rien d'un bloc et dure quelques millisecondes.
 * Sonde : la composition de l'autre famille laissée arrêtée (le changement de monde d'avant).
 */
test('Ramage depuis un monde de l’autre famille : le changement de monde ne repeint rien d’un bloc (C-374)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { pg, fermer } = await ouvrirApp(browser, { invite: false });
  try {
    if (sonde('studio-ramage-bloc'))
      await pg.evaluate(`${P_}.facade.apercuMonde = (cv, m) => window.Toile.repaintWorld(cv, m)`);
    await ouvrirStudio(pg);
    // l'arrivée de Ramage se prépare dans le temps qui reste à chaque image : on attend qu'elle soit prête
    await pg.waitForFunction(
      () => {
        const f = (
          document.getElementById('stBg') as unknown as {
            __fam?: Record<string, { prep?: Record<string, unknown> } | null>;
          }
        ).__fam;
        return (
          !!f && Object.values(f).some((c) => !!c?.prep && Object.keys(c.prep).some((k) => k.startsWith('ramage|')))
        );
      },
      undefined,
      { timeout: 40000 },
    );
    await pg.waitForTimeout(500);
    const r = (await pg.evaluate(() => {
      const T = (window as unknown as { Toile: { repaint: (...a: unknown[]) => unknown } }).Toile;
      let blocs = 0;
      const f = T.repaint;
      T.repaint = function (...a: unknown[]) {
        blocs++;
        return f.apply(this, a);
      };
      const t0 = performance.now();
      (document.querySelector('#stpDots .stp-dot[data-w="ramage"]') as HTMLElement).click();
      const ms = performance.now() - t0;
      T.repaint = f;
      return { blocs, ms: Math.round(ms) };
    })) as { blocs: number; ms: number };
    console.log('C-374 changement de monde vers Ramage', JSON.stringify(r));
    expect(r.blocs, 'aucun repeint d’un bloc au changement de monde').toBe(0);
    expect(r.ms, 'le changement de monde dure quelques millisecondes (avant : ≈ 210 ms)').toBeLessThan(80);
  } finally {
    await fermer();
  }
});
