/**
 * LOT 6b, D2 (C-334) ET D3 (C-335) — LES DISQUES ET LE + D'UNE FICHE QUAND ON EST SEUL (Tom, 29 nov. 2026). Écarts voulus au prototype :
 *  · D2 : « Moi » n'a jamais de petit disque (à côté de « Toi »), ni seul, ni avec d'autres ; le gros disque ne bouge pas ; un disque ajouté ou retiré
 *    dans Peaufiner change sous les yeux, Peaufiner parti (en flaques ; ceux qui restent glissent) ;
 *  · D3 : seul, le « + » est k × 78 de haut (k = sa hauteur d'ordinaire / 58), centré sur « Toi », sa graisse, son écart et sa zone × 78/58, immobile ;
 *    une personne ajoutée ou retirée, il va à sa taille et à sa place d'ordinaire (C-254) d'un seul mouvement, sans saut.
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

interface Plus {
  x: number;
  cy: number;
  s: number;
  z: number;
  trait: number;
  gros: { droite: number; cy: number };
  petit: { droite: number; cy: number } | null;
  bord: number;
}
/** le « + » et les disques, en points de la fiche (l'encre du signe : la largeur de son svg, dont le trait va de 3,08 − 3,08 à 18,92 + 3,08) */
const plus = (pg: Page): Promise<Plus> =>
  pg.evaluate(() => {
    const fi = document.getElementById('detailPoster')!;
    const F = fi.getBoundingClientRect();
    const k = F.width / fi.offsetWidth;
    const b = fi.querySelector<HTMLElement>('.fi-plus-membres')!;
    const sv = b.querySelector('svg')!.getBoundingClientRect();
    const d = (e: Element | null | undefined): { droite: number; cy: number } | null => {
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { droite: (r.right - F.left) / k, cy: (r.top + r.height / 2 - F.top) / k };
    };
    const W = [...fi.querySelectorAll('#dAura .kring:not(.kr-part) .kr-wrap')];
    const r = b.getBoundingClientRect();
    return {
      x: (sv.left - F.left) / k,
      cy: (sv.top + sv.height / 2 - F.top) / k,
      s: sv.height / k,
      z: r.height / k,
      trait: ((sv.height / k) * 6.16) / 22,
      gros: d(W[0])!,
      petit: W.length > 1 ? d(W[W.length - 1]) : null,
      bord: fi.offsetWidth - 24 - (sv.right - F.left) / k,
    };
  });

for (const [w, h] of [
  [390, 844],
  [330, 714],
  [320, 693],
  [430, 932],
] as const)
  for (const nat of NATS)
    test(`D3 : seul, le + invite — plus gros, centré sur « Toi » — ${nat}, ${String(w)} pt`, async ({ page }) => {
      test.setTimeout(180000);
      await page.setViewportSize({ width: w, height: h });
      const id = (await seul(page, nat, { ...stockageFiches(true), promi_prenom: 'Tom' } as Ls))!;
      await ouvrir(page, nat, id);
      // la sonde : le « + » à sa petite taille, seul
      if (sonde('plus-petit'))
        await page.evaluate(() => {
          const s = document.querySelector('.fi-plus-membres svg')!;
          for (const a of ['width', 'height']) s.setAttribute(a, String(+s.getAttribute(a)! / (78 / 58)));
        });
      const a = await plus(page);
      await changer(page, nat, id, ['Rachel']);
      await page.waitForTimeout(900);
      const b = await plus(page);
      const f = 78 / 58;
      const k = b.s / 58;
      expect(b.petit, 'avec quelqu’un : un petit disque').not.toBeNull();
      expect(Math.abs(b.x - b.petit!.droite - 26), 'avec quelqu’un : 26 pt après le dernier petit disque').toBeLessThan(
        0.5,
      );
      expect(Math.abs(b.cy - b.petit!.cy), 'centré sur lui').toBeLessThan(0.5);
      expect(Math.abs(a.s / 78 / k - 1), `seul : sa hauteur / 78 = k (${k.toFixed(4)})`).toBeLessThan(0.02);
      expect(Math.abs(a.cy - a.gros.cy), 'seul : centré sur le gros disque').toBeLessThan(0.5);
      expect(Math.abs(a.z / b.z - f), 'sa zone × f').toBeLessThan(0.02);
      expect(Math.abs(a.trait / b.trait - f), 'sa graisse × f').toBeLessThan(0.02);
      expect(Math.abs(a.x - (a.petit ?? a.gros).droite - 26 * f), 'son écart × f').toBeLessThan(0.5);
      expect(a.bord, 'entier, 24 pt du bord').toBeGreaterThanOrEqual(0);
      await changer(page, nat, id, []);
      await page.waitForTimeout(900);
      const c = await plus(page);
      for (const q of ['x', 'cy', 's', 'z'] as const) expect(Math.abs(c[q] - a[q]), `retirée : ${q}`).toBeLessThan(0.3);
      // immobile au repos
      await page.waitForTimeout(1500);
      expect(await plus(page), 'immobile').toEqual(c);
    });

// C-399 (18 déc. 2026, chef de chantier : « un rouge qui passe au rejeu est un défaut ») : rouge puis vert sur la CI (c7fcb53, 18dfe82) —
// une image de 22 ms où le + a bougé de 20,7 pt pour 16,0 admis. Cause probable, non prouvée : l'heure lue par le relevé (l'image de
// l'horloge) et l'heure de la transition CSS ne coïncident pas quand la machine saute une image. En quarantaine déclarée (@dette).
test(
  'D3 : une personne ajoutée puis retirée, le + change de taille et de place d’un seul mouvement, sans saut, même interrompu',
  { tag: '@dette' },
  async ({ page }) => {
    test.setTimeout(180000);
    const id = (await seul(page, 'Promi', { ...stockageFiches(true), promi_prenom: 'Tom' } as Ls))!;
    await ouvrir(page, 'Promi', id);
    // la sonde : le « + » posé d'un coup
    if (sonde('plus-saute')) await page.emulateMedia({ reducedMotion: 'reduce' });
    const a = await plus(page);
    await toucher(page, '.fi-plus-membres');
    await page.waitForTimeout(1200);
    await changer(page, 'Promi', id, ['Rachel']);
    await page.waitForTimeout(200);
    await toucher(page, BARRE);
    const L = await page.evaluate(
      async ([M]) => {
        const R: Array<{ t: number; x: number; s: number }> = [];
        const b = document.querySelector<HTMLElement>('.fi-plus-membres svg')!;
        const t0 = performance.now();
        let fait = false;
        while (performance.now() - t0 < 2600) {
          await new Promise((s) => requestAnimationFrame(s));
          const r = b.getBoundingClientRect();
          R.push({ t: performance.now(), x: r.left, s: r.height });
          // interrompu : à mi-course, la personne est retirée (la fiche se repose)
          const bouge = R.filter((q, i) => i && Math.abs(q.x - R[i - 1]!.x) > 0.05).length;
          if (!fait && bouge >= 4) {
            fait = true;
            eval(M!);
          }
        }
        return R;
      },
      [`${P_}.magasin.peaufiner(${id},{qui:[]},Date.now())`],
    );
    expect(
      L.filter((q, i) => i && Math.abs(q.s - L[i - 1]!.s) > 0.02).length,
      'il change de taille en plusieurs images',
    ).toBeGreaterThan(3);
    // un saut : plus vite que la pointe de la courbe (deux fois la vitesse moyenne) sur l'écart parcouru, à la durée de l'image près
    // (la course entière, de « Toi » à un petit disque : 66 pt et plus — interrompue, le relevé n'en voit qu'une part)
    const course = Math.max(66, Math.max(...L.map((q) => q.x)) - Math.min(...L.map((q) => q.x)));
    for (let i = 1; i < L.length; i++) {
      const dt = L[i]!.t - L[i - 1]!.t;
      const max = (course * 2 * 1.15 * Math.max(dt, 16.7) * 1.6) / 360 + 1;
      expect(Math.abs(L[i]!.x - L[i - 1]!.x), `image ${String(i)} (${dt.toFixed(0)} ms)`).toBeLessThan(max);
    }
    await page.waitForTimeout(900);
    const c = await plus(page);
    for (const q of ['x', 'cy', 's', 'z'] as const) expect(Math.abs(c[q] - a[q]), `revenu : ${q}`).toBeLessThan(0.3);
  },
);
