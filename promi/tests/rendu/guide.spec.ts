/**
 * LE GUIDE DE FIN DE PARCOURS (lot 9, étape 3) — la vraie app contre le prototype v214b. Juges du prototype reliés : redteam_guide (la phrase, la
 * zone, la flèche), redteam_guide_conditions (C-277 : le Studio obligatoire, un toucher ailleurs redit sa phrase), redteam_ordre_guide (C-146 : jamais
 * le + avant le Studio), redteam_guide_studio (C-172 : le + seulement le Studio sorti), redteam_guide_cloture (C-203 : Partager facultatif, la phrase 2,
 * la fin), redteam_couleurs_exactes (C-204 : les lettres de « Studio »), redteam_guide_calme (C-268 : le guide part au calme).
 */
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { P_, ecart, sonde, vraieApp } from './aides.ts';

const RES = join(import.meta.dirname, 'resultats', 'guide');
const G = `${P_}.guide()`;

async function prototypeGuide(page: Page, theme: 'clair' | 'sombre'): Promise<void> {
  await page.addInitScript((t) => {
    try {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
    } catch {
      /* rien */
    }
    localStorage.setItem('promi_theme', t === 'sombre' ? 'dark' : 'light');
    localStorage.setItem('promi_onb', '1');
    localStorage.setItem('ob_fini', '1');
    localStorage.setItem('promi_veille_off', '1');
  }, theme);
  await page.goto('http://127.0.0.1:8753/app.html?guide=1');
}
/** la zone du Studio ouverte, la phrase tracée */
const ouvert = (pg: Page): Promise<unknown> =>
  pg.waitForFunction(
    () => {
      const g = document.getElementById('guide');
      const tl = (window as unknown as { TraceLettres?: { actif(): boolean } }).TraceLettres;
      // et la phrase tracée jusqu'au bout (plus aucune découpe) : pendant la préparation des lettres, aucun tracé n'est « actif »
      const p = document.getElementById('guidePhrase');
      const tous = p ? [p, ...p.querySelectorAll('*')] : [];
      return (
        !!g &&
        g.getAttribute('data-net') === '1.000' &&
        !tl?.actif() &&
        !!p &&
        tous.every((e) => getComputedStyle(e).clipPath === 'none')
      );
    },
    undefined,
    { timeout: 40000, polling: 100 },
  );
const lire = (pg: Page): Promise<{ angle: number; ph: string; top: number; h: number }> =>
  pg.evaluate(() => {
    const g = document.getElementById('guide')!;
    const p = document.getElementById('guidePhrase')!;
    const d = document.getElementById('device')!;
    const k = d.getBoundingClientRect().width / (d.offsetWidth || 1);
    const r = p.getBoundingClientRect();
    return {
      angle: (JSON.parse(g.getAttribute('data-fleche') ?? '{}') as { angle?: number }).angle ?? 0,
      ph: (p.textContent ?? '').replace(/\s+/g, ' ').trim(),
      top: Math.round(((r.top - d.getBoundingClientRect().top) / k) * 2) / 2,
      h: Math.round((r.height / k) * 2) / 2,
    };
  });

for (const theme of ['clair', 'sombre'] as const)
  test(`le guide, comme le prototype : la phrase du Studio au pixel, sa place, la flèche vers le Studio, ${theme} (C-145, C-204, C-205)`, async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const cA = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      hasTouch: true,
    });
    const cP = await browser.newContext({
      viewport: { width: 430, height: 932 },
      deviceScaleFactor: 3,
      hasTouch: true,
    });
    const A = await cA.newPage();
    const P = await cP.newPage();
    try {
      await Promise.all([
        vraieApp(A, { promi_theme: theme === 'sombre' ? 'dark' : 'light' }, undefined, '&guide=1'),
        prototypeGuide(P, theme),
      ]);
      await Promise.all([ouvert(A), ouvert(P)]);
      await A.waitForTimeout(600);
      // la sonde : la phrase 6 pt plus bas
      if (theme === 'clair' && sonde('guide-phrase-place'))
        await A.addStyleTag({ content: '#device #guidePhrase{margin-top:6px!important}' });
      const [a, p] = await Promise.all([lire(A), lire(P)]);
      expect(a.ph, 'les mots de Tom, mot pour mot').toBe(p.ph);
      expect([a.top, a.h], 'la place de la phrase').toEqual([p.top, p.h]);
      expect(Math.abs(a.angle - p.angle), 'la flèche vise le Studio sous le même angle').toBeLessThanOrEqual(0.5);
      // la phrase au pixel, sur un fond uni (la matière et le flou exceptés : ils viennent de la Toile)
      const im = async (pg: Page): Promise<Buffer> => {
        const r = (await pg.evaluate(() => {
          for (const id of ['guideEau', 'toileCv', 'guideFleche']) {
            const e = document.getElementById(id);
            if (e) e.style.setProperty('visibility', 'hidden', 'important');
          }
          for (const an of document.getAnimations()) an.pause();
          const q = document.getElementById('guidePhrase')!.getBoundingClientRect();
          return {
            x: Math.floor(q.left),
            y: Math.floor(q.top),
            width: Math.ceil(q.width),
            height: Math.ceil(q.height),
          };
        })) as { x: number; y: number; width: number; height: number };
        return pg.screenshot({ clip: r });
      };
      const [ia, ip] = await Promise.all([im(A), im(P)]);
      mkdirSync(RES, { recursive: true });
      writeFileSync(join(RES, `${theme}-phrase-app.png`), ia);
      writeFileSync(join(RES, `${theme}-phrase-prototype.png`), ip);
      const e = ecart(ip, ia);
      expect({ n: e.n, boite: e.boite }, 'la phrase du Studio au pixel').toEqual({ n: 0, boite: null });
    } finally {
      await cA.close();
      await cP.close();
    }
  });

/** toucher au doigt le centre d'un élément */
async function toucher(pg: Page, sel: string): Promise<void> {
  const [x, y] = (await pg.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, sel)) as [number, number];
  await pg.touchscreen.tap(x, y);
}
const etat = (pg: Page): Promise<{ etat: string; vu: string; net: number; couv: number }> =>
  pg.evaluate(`${G}.etat()`) as Promise<{ etat: string; vu: string; net: number; couv: number }>;
async function attendre(pg: Page, f: string, ms = 20000): Promise<void> {
  await pg.waitForFunction(f, undefined, { timeout: ms, polling: 50 });
}

test('le parcours du guide : la couverture, le rappel (C-277), le Studio par-dessus, le + au Studio sorti (C-172), le menu, la clôture, la phrase 2, la fin et le verrou', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await vraieApp(pg, { promi_theme: 'light' }, undefined, '&guide=1');
    // la sonde : le verrou n'est jamais écrit — le guide reviendrait au lancement suivant
    if (sonde('guide-verrou')) await pg.evaluate(`(() => { ${P_}.magasin.noterGuide = () => {}; })()`);
    // 4.1 : la couverture monte (1,4 s) avant que la zone s'ouvre
    await attendre(pg, `!!document.getElementById('guide')`);
    await pg.waitForTimeout(500);
    const e0 = await etat(pg);
    expect(e0.couv, 'à 0,5 s, l’eau monte encore').toBeLessThan(1);
    expect(e0.net, 'à 0,5 s, aucune zone nette').toBe(0);
    await ouvert(pg);
    expect((await etat(pg)).etat, 'la zone du Studio').toBe('studio');
    // C-277 : un toucher ailleurs redit la phrase du Studio, jamais le +
    await pg.touchscreen.tap(195, 420);
    await pg.waitForTimeout(2500);
    expect((await etat(pg)).etat, 'toucher ailleurs : toujours le Studio').toBe('studio');
    expect(await pg.evaluate(`document.getElementById('guide').dataset.rappels`), 'la phrase redite').toBe('1');
    // le Studio touché : il s'ouvre par-dessus le guide, qui reste dessous
    await toucher(pg, '#guideCible');
    await attendre(pg, `document.getElementById('studioScreen').hidden === false`);
    expect((await etat(pg)).etat).toBe('au-studio');
    expect(!!(await pg.evaluate(`!!document.getElementById('guide')`)), 'le guide reste sous le Studio').toBe(true);
    // C-172 : rien du + tant que le Studio n'est pas sorti
    await pg.evaluate(`${P_}.studio().fermer()`);
    const pendant =
      (await pg.evaluate(`new Promise((ok) => { let vu = false; const t0 = performance.now(); const f = () => {
      const st = document.getElementById('studioScreen'), g = document.getElementById('guide');
      if (st && st.hidden === false && g && g.dataset.guide === 'plus') vu = true;
      if (performance.now() - t0 < 3000) requestAnimationFrame(f); else ok(vu); }; f(); })`)) as boolean;
    expect(pendant, 'aucune zone du + tant que le Studio glisse encore').toBe(false);
    await attendre(pg, `${G}.etat().etat === 'plus' && ${G}.etat().net === 1`);
    expect((await etat(pg)).vu, 'le Studio vu : le verrou').toBe('1');
    // le + touché : le menu des natures s'ouvre par-dessus le flou
    await toucher(pg, '#guideCible');
    await attendre(pg, `document.getElementById('accChoix').classList.contains('ouvert')`);
    await pg.waitForTimeout(900);
    // un toucher ailleurs referme le menu : la clôture (« Étoffe ta Toile, et partage-la ! », sur Partager)
    await pg.touchscreen.tap(195, 300);
    await attendre(pg, `${G}.etat().etat === 'partage' && ${G}.etat().net === 1`);
    expect(await pg.evaluate(`document.getElementById('guidePhrase').textContent`)).toBe(
      'Étoffe ta Toile, et partage-la !',
    );
    await pg.waitForFunction(`!window.TraceLettres.actif()`, undefined, { timeout: 15000 });
    // Partager est facultatif : un toucher ailleurs, la phrase 2
    await pg.touchscreen.tap(195, 420);
    await attendre(pg, `${G}.etat().etat === 'reste'`);
    expect(
      await pg.evaluate(`document.getElementById('guidePhrase').firstElementChild.getAttribute('aria-label')`),
    ).toBe('Le reste s’explore à ton rythme !');
    // un toucher, et l'eau se retire
    await pg.waitForFunction(`!window.TraceLettres.actif()`, undefined, { timeout: 15000 });
    await pg.touchscreen.tap(195, 420);
    await attendre(pg, `!document.getElementById('guide')`, 10000);
    expect((await etat(pg)).vu, 'le verrou : le guide ne reviendra plus').toBe('1');
    expect(await pg.evaluate(`${P_}.magasin.etat().autres.promi_guide`), 'écrit dans l’état').toBe('1');
  } finally {
    await c.close();
  }
});

test('au retour du Studio, le fond flouté du guide est la Toile réelle : un autre monde choisi, il est refait avant que la zone du + s’ouvre (C-166)', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await vraieApp(pg, { promi_theme: 'light' }, undefined, '&guide=1');
    await ouvert(pg);
    // la sonde : le guide ne voit plus la Toile changer (le monde et la lecture figés) — le fond n'est jamais refait
    if (sonde('guide-fond'))
      await pg.evaluate(
        `(() => { const f = ${P_}.facade, m = f.mondeCourant(), L = f.lecture(); f.mondeCourant = () => m; f.lecture = () => L; })()`,
      );
    await toucher(pg, '#guideCible');
    await attendre(pg, `document.getElementById('studioScreen').hidden === false`);
    await pg.waitForTimeout(1200);
    // un autre monde, au Studio
    await pg.evaluate(`${P_}.studio().glisser(1)`);
    await pg.waitForTimeout(2500);
    await pg.evaluate(`${P_}.studio().fermer()`);
    await attendre(pg, `${G}.etat().etat === 'plus' && ${G}.etat().net === 1`);
    await pg.waitForTimeout(600);
    const e = (await pg.evaluate(
      `(() => { const e = ${G}.etat(), g = document.getElementById('guide'); return { sig: e.sig, flouSig: e.flouSig, refait: g.dataset.flouRefait || '0' }; })()`,
    )) as {
      sig: string;
      flouSig: string;
      refait: string;
    };
    expect(+e.refait, 'le fond flouté refait').toBeGreaterThanOrEqual(1);
    expect(e.flouSig, 'il montre la Toile d’aujourd’hui (son monde, ses graines, sa vue)').toBe(e.sig);
  } finally {
    await c.close();
  }
});

test('une seule phrase du guide à la fois : une rafale de touchers à l’étape du + ne garde qu’un toucher pendant la transition (comme le prototype), ne saute aucune étape, et deux phrases ne sont jamais visibles ensemble (C-284)', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await vraieApp(pg, { promi_theme: 'light' }, undefined, '&guide=1');
    await ouvert(pg);
    // jusqu'à l'étape du + (le Studio ouvert puis refermé)
    await toucher(pg, '#guideCible');
    await attendre(pg, `document.getElementById('studioScreen').hidden === false`);
    await pg.waitForTimeout(1000);
    await pg.evaluate(`${P_}.studio().fermer()`);
    await attendre(pg, `${G}.etat().etat === 'plus' && ${G}.etat().net === 1 && !window.TraceLettres.actif()`);
    await pg.waitForTimeout(400);
    // la sonde : la phrase neuve paraît pendant que l'ancienne se détrace (elle n'attend plus son départ)
    if (sonde('guide-rafale'))
      await pg.evaluate(() => {
        new MutationObserver(() => {
          const p = document.getElementById('guidePhrase');
          if (p && p.style.getPropertyValue('visibility') === 'hidden') p.style.removeProperty('visibility');
        }).observe(document.getElementById('guide')!, { subtree: true, attributes: true, childList: true });
      });
    // chaque image : les phrases visibles (celle du guide, et celles qui partent en se détraçant)
    const guet = pg.evaluate(`new Promise((ok) => { let max = 0; const t0 = performance.now(); const f = () => {
      const L = [...document.querySelectorAll('#guidePhrase, #guide .gd-part')].filter((e) => getComputedStyle(e).visibility === 'visible' && e.getClientRects().length);
      max = Math.max(max, L.length); if (performance.now() - t0 < 6000) requestAnimationFrame(f); else ok(max); }; f(); })`) as Promise<number>;
    // la suite des états, sans doublon (lue dans la page, à chaque image)
    const suite = pg.evaluate(
      `new Promise((ok) => { const L = []; const t0 = performance.now(); const f = () => { const e = ${G}.etat().etat; if (L[L.length - 1] !== e) L.push(e); if (performance.now() - t0 < 4500) requestAnimationFrame(f); else ok(L); }; f(); })`,
    ) as Promise<string[]>;
    for (let i = 0; i < 6; i++) {
      await pg.touchscreen.tap(195, 420);
      await pg.waitForTimeout(90);
    }
    expect(await guet, 'jamais deux phrases visibles ensemble').toBeLessThanOrEqual(1);
    // le prototype (lot-V141-GUIDE, touche) : le premier toucher avance ; pendant la transition, un seul toucher est gardé
    // (g.__attend) et rejoué quand elle est finie — six touchers font deux étapes, la clôture puis la phrase 2, jamais plus
    expect(await suite, 'aucune étape sautée, et deux au plus').toEqual([
      'plus',
      'vers-partage',
      'partage',
      'vers-reste',
      'reste',
    ]);
  } finally {
    await c.close();
  }
});
