/**
 * C-357 suite (chef de chantier, 7 déc. 2026) — LE « i » TOUCHÉ TRÈS TÔT, AU VRAI DOIGT, SANS ATTENDRE L'AURA POSÉE. Le banc de l'aide attend l'Aura
 * posée + 1 s ; un doigt n'attend pas. L'Aura touchée dans la barre, le « i » touché dès qu'il est touchable (puis 100 et 250 ms après) :
 *   · le doigt tombé sur le « i », l'aide s'ouvre ; tombé ailleurs (l'Aura glissait : le « i » a monté), rien ne s'ouvre ;
 *   · du toucher à l'aide à l'écran, au plus 500 ms (la glissière : 420) ;
 *   · une fois l'aide à l'écran, l'Aura ne reparaît jamais seule (l'« éclair ») jusqu'à la fin de l'ouverture.
 * Chaque image est relevée dans la page (ce qui est au centre de l'appareil). Sonde `aide-tot-tard` : l'ouverture de l'aide retardée de 600 ms.
 */
import { test, expect } from '@playwright/test';
import { vraieApp, sonde, stockageFiches } from './aides.ts';

const RELEVE = `(() => { window.__vu = []; const t0 = performance.now();
  const pas = () => { const d = document.getElementById('device').getBoundingClientRect();
    const e = document.elementFromPoint(d.left + d.width / 2, d.top + d.height * 0.45);
    window.__vu.push([Math.round(performance.now() - t0), e && e.closest('#auraHelp') ? 'aide' : e && e.closest('#auraScreen') ? 'aura' : 'autre']);
    if (window.__vu.length < 400) requestAnimationFrame(pas); };
  requestAnimationFrame(pas); window.__t0 = t0; })()`;

for (const delai of [0, 100, 250]) {
  // LA DETTE (15 déc. 2026, CI de d43b902) : rouge puis vert au rejeu — à la première tentative de la tranche 1, avec deux autres tests de durée de la même
  // tranche, tous verts au rejeu ; cause non prouvée (probable : la machine de la CI lente au départ de la tranche). Le job « dette ». CHANTIERS C-378
  test(
    `le « i » touché au doigt ${String(delai)} ms après qu'il est touchable : l'aide s'ouvre, sans éclair de l'Aura`,
    { tag: '@dette' },
    async ({ browser }) => {
      test.setTimeout(120_000);
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      if (sonde('aide-tot-tard'))
        await page.addInitScript(`(() => { const t = setInterval(() => { const p = window.__promi; if (!p || !p.nav) return; clearInterval(t);
        const o = p.nav.ouvrir.bind(p.nav); p.nav.ouvrir = (v, a) => (v === 'aideAura' ? setTimeout(() => o(v, a), 600) : o(v, a)); }, 5); })()`);
      await vraieApp(page, { ...stockageFiches(true), promi_prenom: 'Tom' });
      // l'Aura touchée dans la barre, au doigt
      const b = await page.evaluate(() => {
        const r = document.getElementById('souffleBtn')!.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      await page.touchscreen.tap(b[0]!, b[1]!);
      // le « i » touchable : visible, et c'est lui qui est sous son centre
      const i = (await page
        .waitForFunction(
          () => {
            const e = document.getElementById('auraInfoBtn');
            if (!e) return null;
            const r = e.getBoundingClientRect();
            if (!r.width) return null;
            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;
            return document.elementFromPoint(x, y) === e ? [x, y] : null;
          },
          null,
          { polling: 'raf', timeout: 20_000 },
        )
        .then((h) => h.jsonValue())) as [number, number];
      if (delai) await page.waitForTimeout(delai);
      // le doigt vise le « i » là où il est À CET INSTANT (l'Aura glisse encore : il se déplace avec elle)
      const ici = (await page.evaluate(() => {
        const r = document.getElementById('auraInfoBtn')!.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      })) as [number, number];
      i[0] = ici[0];
      i[1] = ici[1];
      await page.evaluate(RELEVE);
      await page.evaluate(
        `(() => { window.__ev = []; for (const n of ['pointerdown','pointerup','pointercancel','click']) addEventListener(n, (e) => { const t = e.target; const r = document.getElementById('auraInfoBtn').getBoundingClientRect(); window.__ev.push([n, t.id || String(t.className), Math.round(e.clientY), Math.round(r.top), Math.round(r.bottom), e.timeStamp - window.__t0]); }, true); })()`,
      );
      const tTouche = (await page.evaluate('performance.now() - window.__t0')) as number;
      await page.touchscreen.tap(i[0], i[1]);
      await page.waitForTimeout(2500);
      const vu = (await page.evaluate('window.__vu')) as Array<[number, string]>;
      const ev = (await page.evaluate('window.__ev')) as Array<[string, string, number, number, number, number]>;
      const appui = ev.find((x) => x[0] === 'pointerdown');
      expect(appui, 'le doigt est arrivé').toBeTruthy();
      // C-378 (15 déc. 2026, CI de 3528f93 : 562 ms) : l'instant du toucher est celui de l'ÉVÉNEMENT dans la page (§7), jamais l'appel du test — le
      // trajet du test au navigateur, lent sur la CI, comptait dans les 500 ms
      const tAppui = appui![5] ?? tTouche;
      if (appui![1] !== 'auraInfoBtn') {
        // l'Aura glissait encore : le « i » a monté entre la visée et l'appui — le doigt est tombé ailleurs (y ${appui![2]}, le « i » à ${appui![3]}–${appui![4]}).
        // Ce que voit un doigt qui manque la cible : rien ne s'ouvre, et l'Aura ne clignote pas.
        expect(
          vu.filter(([t, q]) => t >= tTouche && q === 'aide').length,
          'rien ne s’ouvre sous un doigt qui a manqué le « i »',
        ).toBe(0);
        expect(appui![2] < appui![3] || appui![2] > appui![4], 'le doigt était hors du « i » à l’appui').toBe(true);
      } else {
        const premiere = vu.find(([t, q]) => t >= tAppui && q === 'aide');
        expect(premiere, "l'aide s'ouvre").toBeTruthy();
        expect(premiere![0] - tAppui, 'du toucher à l’aide à l’écran').toBeLessThanOrEqual(500);
        const apres = vu.filter(([t]) => t > premiere![0]);
        expect(
          apres.filter(([, q]) => q === 'aura').length,
          'l’Aura ne reparaît jamais seule une fois l’aide à l’écran',
        ).toBe(0);
      }
      await ctx.close();
    },
  );
}
