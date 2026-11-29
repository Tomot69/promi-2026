/**
 * LOT 6b, D2 (C-334) ET D3 (C-335) — LES DISQUES ET LE + D'UNE FICHE QUAND ON EST SEUL (Tom, 29 nov. 2026). Écarts voulus au prototype :
 *  · D2 : « Moi » n'a jamais de petit disque (à côté de « Toi »), ni seul, ni avec d'autres ; le gros disque ne bouge pas ; un disque ajouté ou retiré
 *    dans Peaufiner change sous les yeux, Peaufiner parti (en flaques ; ceux qui restent glissent) ;
 */
import { test, expect, type Page } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { vraieApp, sonde, stockageFiches, MAC_DE_TOM, P_, RACINE } from './aides.ts';

type Ls = Record<string, string>;
type Nat = 'Promi' | 'Chiche' | 'Cercle';
const NATS: Nat[] = ['Promi', 'Chiche', 'Cercle'];
const ev = <T>(pg: Page, code: string): Promise<T> => pg.evaluate(code);

/** l'état des fiches : un Promi et un Chiche à « Moi » (écrit par l'onboarding : la majuscule), à moi seul ; un Cercle neuf où je suis seul */
async function seul(pg: Page, nat: Nat, ls0: Ls): Promise<string | null> {
  const e = JSON.parse(ls0['promi_state']!) as { promises: Array<Record<string, unknown>> };
  const p = e.promises.find(
    (q) =>
      !q['draft'] &&
      !q['nuee'] &&
      !!q['chiche'] === (nat === 'Chiche') &&
      q['status'] === 'encours' &&
      (!q['from'] || q['from'] === 'moi'),
  );
  if (nat !== 'Cercle') {
    if (!p) return null;
    p['who'] = 'Moi';
    delete p['avec'];
  }
  await vraieApp(pg, { ...ls0, promi_state: JSON.stringify(e) });
  if (nat === 'Cercle') return ev<string>(pg, `${P_}.magasin.creerCercle('Le jardin',[],Date.now())`);
  return String(p!['id']);
}
const toucher = (pg: Page, sel: string): Promise<void> =>
  pg.evaluate((sel) => {
    const b = document.querySelector<HTMLElement>(sel)!;
    const r = b.getBoundingClientRect();
    for (const t of ['pointerdown', 'pointerup'])
      b.dispatchEvent(
        new PointerEvent(t, {
          bubbles: true,
          pointerId: 3,
          clientX: r.left + r.width / 2,
          clientY: r.top + r.height / 2,
        }),
      );
  }, sel);
async function ouvrir(pg: Page, nat: Nat, id: string): Promise<void> {
  await ev(pg, nat === 'Cercle' ? `${P_}.fiche().ouvrirCercle(${JSON.stringify(id)})` : `${P_}.fiche().ouvrir(${id})`);
  await pg.waitForFunction(() => {
    const f = document.getElementById('detailPoster');
    return !!f && !f.hidden && !f.classList.contains('fi-bas');
  });
  await pg.waitForTimeout(900);
}
const changer = (pg: Page, nat: Nat, id: string, noms: string[]): Promise<unknown> =>
  ev(
    pg,
    nat === 'Cercle'
      ? `${P_}.magasin.membresCercle(${JSON.stringify(id)},${JSON.stringify(noms)})`
      : `${P_}.magasin.peaufiner(${id},{qui:${JSON.stringify(noms)}},Date.now())`,
  );
const BARRE = '#dpDetails .dpd-tog';
interface Vu {
  petits: string[];
  gros: number[];
}
const lire = (pg: Page): Promise<Vu> =>
  pg.evaluate(() => {
    const N = document.getElementById('dAura')!;
    const g = N.querySelector('.kring-moi .kr-wrap')!.getBoundingClientRect();
    return {
      petits: [...N.querySelectorAll<HTMLElement>('.kring:not(.kring-moi):not(.kr-part)')].map((e) =>
        e.innerText.trim(),
      ),
      gros: [g.left, g.top, g.width, g.height],
    };
  });
const etatTom = (): Ls | null => {
  const d = join(RACINE, 'etats');
  if (!MAC_DE_TOM || !existsSync(d)) return null;
  const f = readdirSync(d)
    .filter((x) => x.startsWith('tom-') && x.endsWith('.json'))
    .sort()
    .pop();
  return f ? (JSON.parse(readFileSync(join(d, f), 'utf8')) as { ls: Ls }).ls : null;
};

for (const [w, h] of [
  [390, 844],
  [330, 714],
] as const)
  for (const nat of NATS)
    test(`D2 : seul, plus de petit « Moi » à côté de « Toi » — ${nat}, ${String(w)} pt`, async ({ page }) => {
      test.setTimeout(180000);
      await page.setViewportSize({ width: w, height: h });
      for (const ls of [{ ...stockageFiches(true), promi_prenom: 'Tom' } as Ls, etatTom()]) {
        if (!ls) continue;
        const id = await seul(page, nat, ls);
        if (id == null) continue;
        await ouvrir(page, nat, id);
        // la sonde : le petit « Moi » remis
        if (sonde('moi-double'))
          await page.evaluate(() => {
            const k = document.querySelector('#dAura .kring-moi')!.cloneNode(true) as HTMLElement;
            k.classList.remove('kring-moi');
            k.querySelector('.kr-n')!.textContent = 'Moi';
            document.querySelector('#dAura .aura-track')!.appendChild(k);
          });
        const a = await lire(page);
        const moi = (v: Vu): string[] => v.petits.filter((x) => /^(moi|toi)$/i.test(x));
        expect(moi(a), 'seul : aucun petit « Moi »').toEqual([]);
        // sur un Cercle, son propre disque reste (son nom, son anneau : ce n'est pas moi)
        expect(a.petits.length, 'seul : aucun autre disque').toBe(nat === 'Cercle' ? 1 : 0);
        if (nat !== 'Cercle') {
          await changer(page, nat, id, ['Moi', 'Rachel']);
          await page.waitForTimeout(900);
          const b = await lire(page);
          expect(b.petits, 'une personne ajoutée : son petit disque seul').toEqual(['Rachel']);
          expect(b.gros, 'le gros disque ne bouge pas').toEqual(a.gros);
          await changer(page, nat, id, []);
          await page.waitForTimeout(900);
          const c = await lire(page);
          expect(c, 'retirée : l’état seul').toEqual(a);
        }
        // fermée et rouverte (l'état relu)
        await ev(page, `${P_}.fiche().fermer()`);
        await page.waitForTimeout(600);
        await ouvrir(page, nat, id);
        expect(await lire(page), 'rouverte : la même').toEqual(a);
      }
    });

test('D2 : une personne ajoutée ou retirée dans Peaufiner paraît et part en flaques, Peaufiner parti (C-271)', async ({
  page,
}) => {
  test.setTimeout(180000);
  const id = (await seul(page, 'Promi', { ...stockageFiches(true), promi_prenom: 'Tom' } as Ls))!;
  await ouvrir(page, 'Promi', id);
  for (const [noms, mode] of [
    [['Rachel'], 'ouvre'],
    [[], 'couvre'],
  ] as const) {
    await toucher(page, '.fi-plus-membres');
    await page.waitForTimeout(1200);
    // la sonde : le disque change d'un coup, sans flaques
    if (sonde('disque-sec')) await page.emulateMedia({ reducedMotion: 'reduce' });
    const avant = (await lire(page)).petits;
    await changer(page, 'Promi', id, [...noms]);
    await page.waitForTimeout(300);
    expect((await lire(page)).petits, 'sous Peaufiner, la rangée attend').toEqual(avant);
    await toucher(page, BARRE);
    const modes = await page.evaluate(async () => {
      const vus = new Set<string>();
      const fin = performance.now() + 2500;
      while (performance.now() < fin) {
        await new Promise((s) => requestAnimationFrame(s));
        for (const k of document.querySelectorAll<HTMLElement>('#dAura .kring'))
          if (k.dataset['flaquesMode']) vus.add(k.dataset['flaquesMode']);
      }
      return [...vus];
    });
    expect(modes, `en flaques (${mode})`).toEqual([mode]);
    expect((await lire(page)).petits).toEqual([...noms]);
    expect(await page.locator('#dAura .kr-part').count(), 'rien d’oublié').toBe(0);
  }
});
