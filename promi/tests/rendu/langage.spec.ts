/**
 * C-348 — LE MÊME LANGAGE PARTOUT (Tom, 30 nov. 2026 : « la même partout même language pour même elements » ; C-247) — ce qui monte du bas monte d'un
 * seul mouvement (0,4 s, cubic-bezier(.32,.72,0,1) : une fiche, l'Index, une personne, l'Aura, son aide, le tiroir Peaufiner — peaufiner-tiroir.spec) ;
 * ce qui se plie et se déplie, d'un seul aussi (360 ms, aller-retour quadratique : le titre, la NOTE, les rangées de Peaufiner, MEMBRES, les disques, la
 * rangée des gestes du Fil). Les valeurs sont écrites EN DUR ici. Deux exceptions nommées : la page + (0,46 s, C-331, Tom : l'inverse exact de la
 * fermeture du prototype) et le Fil, qui glisse de la droite (0,34 s, le prototype).
 */
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { RACINE, vraieApp, images, sonde, stockageCercles, stockageFiches, P_ } from './aides.ts';

const SRC = join(RACINE, 'promi', 'src');
const tous = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? tous(p) : /\.(ts|css)$/.test(f) ? [p] : [];
  });
const IMG = 1000 / 60;
const doux = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);

test('le même langage : une seule durée et une seule courbe par type de mouvement, dans un seul fichier (C-348, C-247)', () => {
  const F = tous(SRC).filter((p) => !/jetons|moteur|repris/.test(p));
  const lu = (p: string): string => {
    const s = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    // la sonde : une rangée qui se plie à sa façon
    return sonde('langage-plie') && p.endsWith('fil.ts')
      ? s + '\nconst D = 360; const e = u < 0.5 ? 2 * u * u : 1;'
      : s;
  };
  const ou = (re: RegExp, q: string[] = F): string[] =>
    q
      .filter((p) => re.test(lu(p)))
      .map((p) => relative(SRC, p))
      .sort();
  const E = F.filter((p) => /ecrans|animation/.test(p) && p.endsWith('.ts'));
  expect(ou(/\?\s*2 \* \w+ \* \w+/, E), 'l’aller-retour quadratique : un seul').toEqual(['animation/plie.ts']);
  expect(ou(/(=|:|\/)\s*360\b/, E), '360 ms : une seule fois').toEqual(['animation/plie.ts']);
  expect(ou(/0\.32, ?0\.72, ?0, ?1/), 'la courbe de ce qui monte, et ses deux exceptions nommées').toEqual([
    'animation/tiroir.ts',
    'design/base.css',
    'ecrans/liste/ecran-liste.css', // le Fil, de la droite (0,34 s)
    'ecrans/page-plus/page-plus.css', // la page + (0,46 s, C-331)
  ]);
  expect(ou(/masqueFlaques\((corps|peauf)\b|enFlaques\((corps|peauf)\b/), 'aucun panneau Peaufiner en flaques').toEqual(
    [],
  );
  expect(readFileSync(join(SRC, 'animation', 'plie.ts'), 'utf8')).toContain('PLIE = { duree: 360 }');
  expect(readFileSync(join(SRC, 'animation', 'tiroir.ts'), 'utf8')).toContain(
    'MONTE = { duree: 400, courbe: [0.32, 0.72, 0, 1] }',
  );
  // ce qui se plie passe par plie.ts
  for (const f of ['fiche/fiche.ts', 'fiche/membres.ts', 'fiche/peaufiner.ts', 'peaufiner/briques.ts', 'fil/fil.ts'])
    expect(lu(join(SRC, 'ecrans', f)), f).toMatch(/animation\/plie\.ts/);
  for (const f of ['fiche/peaufiner.ts', 'page-plus/page-plus.ts'])
    expect(lu(join(SRC, 'ecrans', f)), f).toMatch(/tiroir\((corps|peauf), 'Peaufiner'\)/);
});

test('le même langage : les écrans qui montent du bas ont la même durée et la même courbe (C-348, C-247)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  const lire = (s: string): Promise<string[]> =>
    page.evaluate((q) => {
      const e = document.querySelector<HTMLElement>(q);
      if (!e) return ['absent ' + q];
      const c = getComputedStyle(e);
      const i = c.transitionProperty.split(', ').indexOf('transform');
      const t = c.transitionTimingFunction.match(/cubic-bezier\([^)]*\)|[a-z-]+/g) ?? [];
      return [c.transitionDuration.split(', ')[i] ?? '', t[i] ?? ''];
    }, s);
  if (sonde('langage-monte')) await page.addStyleTag({ content: '#indexSheet{transition-duration:.3s!important}' });
  for (const s of ['#detailPoster', '#indexSheet', '#personSheet', '#auraScreen', '#auraHelp'])
    expect(await lire(s), s).toEqual(['0.4s', 'cubic-bezier(0.32, 0.72, 0, 1)']);
});

async function presser(pg: Page, sel: string, n: number): Promise<void> {
  await pg.evaluate(
    ([s, i]) => {
      const b = document.querySelectorAll<HTMLElement>(s)[i]!;
      const r = b.getBoundingClientRect();
      const g = { bubbles: true, pointerId: 3, clientX: r.left + 20, clientY: r.top + 20 };
      b.dispatchEvent(new PointerEvent('pointerdown', g));
      (window as unknown as { __leve: () => void }).__leve = () => b.dispatchEvent(new PointerEvent('pointerup', g));
    },
    [sel, n] as const,
  );
}
const lever = (pg: Page): Promise<void> =>
  pg.evaluate(() => {
    (window as unknown as { __leve: () => void }).__leve();
  });

test('le même langage : ce qui se plie, à chaque image sur la même courbe, en 360 ms — À QUI, AVANT, LE TRAIT, MEMBRES, les gestes du Fil (C-348)', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  if (sonde('langage-sec'))
    await page.evaluate(() => {
      window.matchMedia = ((q: string) => ({
        matches: q.includes('reduce'),
        media: q,
      })) as unknown as typeof matchMedia;
    });
  async function juger(nom: string, toucher: () => Promise<void>, lire: () => Promise<number>): Promise<void> {
    for (const sens of ['déplie', 'replie']) {
      const de = await lire();
      await toucher();
      const V: number[] = [];
      for (let k = 0; k <= 26; k++) {
        V.push(await lire());
        await images(page, 1);
      }
      const vers = V.at(-1)!;
      expect(Math.abs(vers - de), `${nom}, ${sens} : il bouge`).toBeGreaterThan(20);
      V.forEach((v, k) => {
        const u = Math.min(1, (k * IMG) / 360);
        expect((v - de) / (vers - de), `${nom}, ${sens}, image ${String(k)}`).toBeCloseTo(doux(u), 1);
      });
      // en cours, jamais arrivé avant l'heure
      expect(Math.abs((V[10]! - de) / (vers - de) - doux((10 * IMG) / 360))).toBeLessThan(0.05);
    }
  }
  // les rangées du Peaufiner d'un Promi à quelqu'un
  await page.evaluate(
    `(() => { const P = ${P_}; P.fiche().ouvrir(P.magasin.etat().paroles.find((x) => !x.draft && !x.nuee && !x.chiche && x.status !== 'tenu' && x.who && !/^moi/i.test(x.who)).id); })()`,
  );
  await images(page, 120);
  await presser(page, '#dpdTog', 0);
  await lever(page);
  await images(page, 60);
  const rang = (n: string): Promise<number> =>
    page.evaluate(
      (l) => [...document.querySelectorAll('#dpdCorps .s2-lab')].findIndex((e) => e.textContent?.trim() === l),
      n,
    );
  const labs = await page.evaluate(() =>
    [...document.querySelectorAll('#dpdCorps .s2-lab')].map((e) => e.textContent!.trim()),
  );
  for (const l of ['À QUI', 'ÉCHÉANCE', 'AVANT', 'LE TRAIT'].filter((x) => labs.includes(x))) {
    const i = await rang(l);
    await juger(
      l,
      async () => {
        await presser(page, '#dpdCorps .s2-lab', i);
        await lever(page);
      },
      () =>
        page.evaluate(
          (n) => document.querySelectorAll('#dpdCorps .s2-lab')[n]!.closest<HTMLElement>('.s2-reg')!.offsetHeight,
          i,
        ),
    );
  }
  expect(labs.filter((x) => ['À QUI', 'ÉCHÉANCE', 'AVANT', 'LE TRAIT'].includes(x)).length).toBeGreaterThanOrEqual(2);
  await page.evaluate(`${P_}.fiche().fermer()`);
  await images(page, 60);
  // MEMBRES
  await page.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  await images(page, 90);
  await presser(page, '#dpdTog', 0);
  await lever(page);
  await images(page, 60);
  await juger(
    'MEMBRES',
    async () => {
      await presser(page, '#npMemb .np-lab', 0);
      await lever(page);
    },
    () => page.evaluate(() => document.getElementById('npMemb')!.offsetHeight),
  );
  await page.evaluate(`${P_}.fiche().fermer()`);
  await images(page, 60);
  // la ligne de noms d'une fiche (C-353), les trois natures
  for (const q of ["ouvrirCercle('n1')", 'ouvrir(148)', 'ouvrir(162)']) {
    await page.evaluate(`${P_}.fiche().${q}`);
    await images(page, 90);
    await juger(
      `la ligne de noms, ${q}`,
      async () => {
        await presser(page, '#dptQui', 0);
        await lever(page);
      },
      () =>
        page.evaluate(() => {
          const b = document.getElementById('fiMembres')!;
          return b.hidden ? 0 : b.getBoundingClientRect().height;
        }),
    );
    await page.evaluate(`${P_}.fiche().fermer()`);
    await images(page, 60);
  }
});

test('le même langage : la rangée des gestes du Fil se déplie et se replie sur la même courbe, les bandeaux dessous glissent avec elle (C-348)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, stockageFiches(), 123456);
  await page.locator('#filBtn').dispatchEvent('pointerdown');
  await page.locator('#filBtn').dispatchEvent('pointerup');
  await images(page, 90);
  if (sonde('langage-fil'))
    await page.evaluate(() => {
      window.matchMedia = ((q: string) => ({
        matches: q.includes('reduce'),
        media: q,
      })) as unknown as typeof matchMedia;
    });
  // « finir la maquette » (149), le seul bandeau qui attend un geste : sa date est passée (TRACER, REPORTER)
  const i = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#feedList .s4-carte')].findIndex((e) => e.dataset['pid'] === '149'),
  );
  await page.evaluate(() => {
    document.getElementById('feedList')!.scrollTop = 2900;
  });
  await presser(page, '#feedList .s4-carte', i);
  await images(page, 60);
  await lever(page);
  expect(await page.evaluate(() => document.querySelectorAll('#feedList .s4-acte').length), 'TRACER, REPORTER').toBe(2);
  const lire = (): Promise<[number, number]> =>
    page.evaluate((k) => {
      const C = document.querySelectorAll('#feedList .s4-carte');
      const r = document.querySelector<HTMLElement>('#feedList .s4-actes');
      const c = r ? /inset\(0(?:px)? 0(?:px)? ([\d.]+)px/.exec(r.style.clipPath) : null;
      return [
        C[k + 1]!.getBoundingClientRect().top - C[k]!.getBoundingClientRect().top,
        r ? 50 - (c ? parseFloat(c[1]!) : 0) : 0,
      ];
    }, i);
  expect(await lire(), 'dépliée').toEqual([202, 50]);
  for (const sens of ['replie', 'déplie']) {
    const [a, b] = sens === 'replie' ? [1, 0] : [0, 1];
    await presser(page, '#feedList .s4-carte', i);
    let k = 0;
    // l'appui maintenu : 480 ms, puis le mouvement part
    const de = (await lire())[0];
    while (k++ < 40 && Math.abs((await lire())[0] - de) < 0.01) await images(page, 1);
    await lever(page);
    for (let m = 1; m <= 24; m++) {
      const [y, h] = await lire();
      const e = doux(Math.min(1, (m * IMG) / 360));
      expect((y - 140) / 62, `${sens}, image ${String(m)} : le bandeau dessous`).toBeCloseTo(a + (b - a) * e, 1);
      expect(Math.abs(h / 50 - (a + (b - a) * e)), `${sens}, image ${String(m)} : la rangée`).toBeLessThan(0.06);
      await images(page, 1);
    }
    expect((await lire())[0], sens).toBe(140 + 62 * b);
  }
});
