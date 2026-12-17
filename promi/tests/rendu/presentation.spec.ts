/**
 * LOT 8b — « REVOIR LA PRÉSENTATION » (les Réglages ; le prototype : `#replayOnb` → `obReplay` → `demarrer(true)`, l. 39982–40009, et `planter`,
 * l. 39638–39664). Le point à ne pas rater (chef de chantier, 17 déc. 2026) : la présentation se rejoue SANS TOUCHER aux paroles ni aux Cercles de
 * Tom. Sur un état de dix paroles et un Cercle, au vrai doigt :
 *  · la rangée touchée, les Réglages se referment, la page de la parole s'écrit (le prénom connu : sa page est sautée) ;
 *  · la Toile se tait (aucune dalle de parole ni de Cercle), les données restent : paroles, Cercles, membres identiques au caractère près ;
 *  · tracée, la parole s'AJOUTE : les dix paroles d'avant inchangées, le Cercle et ses membres aussi ; toutes les dalles reviennent sur la Toile ;
 *  · « Promi planté ! » dit le texte de Tom du rejeu (C-159) : « Une nouvelle dalle sur ta Toile, félicitations. Plus qu’à le tenir. »
 */
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { P_, RACINE, sonde, vraieApp } from './aides.ts';

const ONB = `${P_}.onboarding()`;
const ETAT = JSON.parse(readFileSync(join(RACINE, 'banc-etats', 'etat-cercle.json'), 'utf8')) as Record<string, string>;

/** ce qui ne doit pas bouger : chaque parole (ses champs d'identité et d'état), les Cercles, leurs membres */
const donnees = (pg: Page): Promise<string> =>
  pg.evaluate(`(() => { const e = ${P_}.magasin.etat();
    return JSON.stringify({ paroles: e.paroles.map((p) => [p.id, p.title, p.status, p.who, p.chiche, p.nuee ?? null, p.draft ?? false, p.ech ?? null]),
      cercles: e.cercles, membres: e.membres, infos: e.infosCercles }); })()`) as Promise<string>;
/** les graines de la Toile vivante : celles des paroles, celles des Cercles */
const toile = (pg: Page): Promise<{ paroles: number; cercles: number }> =>
  pg.evaluate(`(() => { const g = ${P_}.facade.lecture().graines;
    return { paroles: g.filter((x) => x.pid != null).length, cercles: g.filter((x) => x.kind === 'nuee').length }; })()`) as Promise<{
    paroles: number;
    cercles: number;
  }>;

async function toucher(pg: Page, sel: string): Promise<void> {
  const b = await pg.locator(sel).boundingBox();
  if (!b) throw new Error(`introuvable : ${sel}`);
  await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

test('« Revoir la présentation » : la présentation se rejoue sans toucher aux paroles ni aux Cercles ; la parole tracée s’ajoute, toutes les dalles reviennent, le texte du rejeu (C-159)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await vraieApp(pg, {
      ...ETAT,
      promi_prenom: 'Tom',
      promi_theme: 'light',
      promi_onb: '1',
      ob_fini: '1',
      promi_guide: '1',
    });
    await pg.waitForTimeout(2500);
    const avant = await donnees(pg);
    const t0 = await toile(pg);
    expect(t0.paroles, 'la Toile porte les dix paroles').toBe(10);
    await pg.evaluate(`${P_}.nav.ouvrir('reglages')`);
    await pg.waitForSelector('#settingsScreen.couvre', { timeout: 30000 });
    await pg.locator('#replayOnb').scrollIntoViewIfNeeded();
    await pg.waitForTimeout(400);
    await toucher(pg, '#replayOnb');
    // la page du prénom sautée : la page de la parole, écrite et posée
    await pg.waitForFunction(
      `(() => { const e = ${ONB}?.etat(); return !!e && e.page === 'parole' && e.pose; })()`,
      undefined,
      {
        timeout: 30000,
        polling: 100,
      },
    );
    expect(await pg.evaluate(`${ONB}.etat().prenom`), 'le prénom connu').toBe('Tom');
    expect(
      await pg.evaluate(
        () => !document.getElementById('settingsScreen') || document.getElementById('settingsScreen')!.hidden,
      ),
      'les Réglages refermés',
    ).toBe(true);
    // la Toile se tait, les données restent
    await pg.waitForTimeout(1500);
    // la sonde : un rejeu qui vide les données (le premier lancement)
    if (sonde('rejeu-vide'))
      await pg.evaluate(`${P_}.magasin.importer({ promi_state: JSON.stringify({ v: 1, promises: [], NUE: {} }) })`);
    expect(await toile(pg), 'la Toile se tait').toEqual({ paroles: 0, cercles: 0 });
    expect(await donnees(pg), 'pendant la présentation, les paroles et les Cercles intacts').toBe(avant);
    // la parole écrite, le trait tracé au doigt jusqu'au bout
    const [x, y] = (await pg.evaluate(() => {
      const r = document.querySelector('#onbPh .onbv-pm')!.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    })) as [number, number];
    await pg.touchscreen.tap(x, y);
    await pg.keyboard.type('revoir la mer');
    await pg.waitForTimeout(600);
    await pg.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await pg.waitForFunction(
      `(() => ${ONB}.etat().invite && !window.TraceLettres.actif() && !document.querySelector('#onbV [data-flaques-mode]'))()`,
      undefined,
      { timeout: 30000, polling: 100 },
    );
    await pg.waitForTimeout(400);
    const g = (await pg.evaluate(() => {
      const cv = document.getElementById('onbTrait')!;
      const r = cv.getBoundingClientRect();
      const d = document.getElementById('device')!;
      const k = d.getBoundingClientRect().width / (d.offsetWidth || 1);
      const [dx, dy] = (cv.dataset['depart'] ?? '0,0').split(',').map(Number);
      const [ax, ay] = (cv.dataset['arrivee'] ?? '0,0').split(',').map(Number);
      return { x0: r.left, y0: r.top, k, dx, dy, ax, ay };
    })) as { x0: number; y0: number; k: number; dx: number; dy: number; ax: number; ay: number };
    const P = (u: number): [number, number] => [
      g.x0 + (g.dx + (g.ax - g.dx) * u) * g.k,
      g.y0 + (g.dy + (g.ay - g.dy) * u) * g.k,
    ];
    await pg.mouse.move(...P(0));
    await pg.mouse.down();
    for (let i = 1; i <= 24; i++) {
      await pg.mouse.move(...P((1.05 * i) / 24));
      await pg.waitForTimeout(16);
    }
    await pg.mouse.up();
    await pg.waitForFunction(`${ONB}.etat().page === 'fin'`, undefined, { timeout: 20000 });
    // la parole tracée s'ajoute ; les dix d'avant, le Cercle et ses membres, inchangés
    const apres = JSON.parse(await donnees(pg)) as {
      paroles: unknown[][];
      cercles: unknown;
      membres: unknown;
      infos: unknown;
    };
    const av = JSON.parse(avant) as typeof apres;
    expect(apres.paroles.length, 'une parole de plus').toBe(av.paroles.length + 1);
    expect(apres.paroles.slice(0, av.paroles.length), 'les paroles d’avant, inchangées').toEqual(av.paroles);
    expect(apres.paroles.at(-1)?.[1], 'la parole tracée').toBe('revoir la mer');
    expect([apres.cercles, apres.membres, apres.infos], 'les Cercles et leurs membres, inchangés').toEqual([
      av.cercles,
      av.membres,
      av.infos,
    ]);
    // toutes les dalles reviennent (les dix, la neuve, le Cercle)
    await pg.waitForTimeout(1500);
    expect(await toile(pg), 'toutes les dalles revenues').toEqual({ paroles: 11, cercles: t0.cercles });
    // C-159 : le texte de Tom du rejeu
    expect(await pg.evaluate(() => document.querySelector('#onbV .onbv-ton')?.textContent)).toBe(
      'Une nouvelle dalle sur ta Toile, félicitations. Plus qu’à le tenir.',
    );
  } finally {
    await c.close();
  }
});
