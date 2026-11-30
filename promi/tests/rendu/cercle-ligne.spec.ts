/**
 * C-341 — LA LIGNE DES MEMBRES D'UN CERCLE (Tom, 30 nov. 2026 : « dans un cercle quand il y a la place sur la ligne tu mets pas encore + x tu les
 * mets ») : « Avec … » sur la fiche, MEMBRES dans Peaufiner — autant de prénoms entiers que la ligne peut en contenir, « +N » seulement s'il en
 * reste, N exact (moi jamais compté). Écart voulu au prototype (ECARTS_ADMIS) : il en nommait deux au plus, puis « +N » moi compris.
 * Le juge cherche lui-même le maximum : il écrit chaque texte possible à la place même de la ligne et le mesure rendu.
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, sonde, stockageCercles, P_ } from './aides.ts';

export const ECARTS_ADMIS = [
  'C-341 « Avec … » et MEMBRES nomment autant de membres que la ligne en contient ; « +N » : les autres, sans moi (le prototype : deux, puis le reste moi compris)',
] as const;

const NOMS = [
  'Lou',
  'Rachel',
  'Jean-Baptiste',
  'Léa',
  'Marion',
  'Nico',
  'Anne',
  'Adrien',
  'Maman',
  'Bo',
  'Mimi',
  'Alexandre',
];
const FENETRES = [
  [320, 693],
  [390, 844],
  [430, 932],
  [330, 714],
  [390, 692],
] as const;

type Vu = { texte: string; droite: number; bord: number; lignes: number; max: string; jeu: number };
/** la ligne `sel` telle qu'on la voit, et le texte le plus long qui tient à sa place (la plus longue forme d'abord) ; `lab` : le libellé à sa gauche */
const lire = (pg: Page, sel: string, noms: string[], sep: string, avant: string, lab: string | null): Promise<Vu> =>
  pg.evaluate(
    ([sel, noms, sep, avant, lab]) => {
      const e = document.querySelector<HTMLElement>(sel)!;
      const k = e.getBoundingClientRect().width / e.offsetWidth || 1;
      const texte = e.textContent ?? '';
      const l = lab ? document.querySelector<HTMLElement>(lab)! : null;
      const hote = l ? e.parentElement! : e;
      const H = hote.getBoundingClientRect();
      const s = getComputedStyle(hote);
      const bord = H.right - (l ? (parseFloat(s.paddingRight) + parseFloat(s.borderRightWidth)) * k : 0);
      const gauche = l ? l.getBoundingClientRect().right + 12 * k : H.left;
      const m = (t: string): DOMRect => {
        const c = e.cloneNode(false) as HTMLElement;
        c.removeAttribute('id');
        c.style.cssText = `${e.style.cssText};position:absolute;visibility:hidden;white-space:nowrap;width:auto;max-width:none`;
        c.className = e.className;
        c.textContent = t;
        e.parentElement!.appendChild(c);
        const r = c.getBoundingClientRect();
        c.remove();
        return r;
      };
      const formes = noms.map((_, i) => {
        const n = noms.length - i;
        return avant + noms.slice(0, n).join(sep) + (i ? `${sep}+${String(i)}` : '');
      });
      const max = formes.find((t) => m(t).width <= bord - gauche + 0.05 * k) ?? '';
      const g = document.createRange();
      g.selectNodeContents(e);
      const R = [...g.getClientRects()].filter((r) => r.width > 1);
      return {
        texte,
        droite: Math.max(...R.map((r) => r.right)),
        bord,
        lignes: new Set(R.map((r) => Math.round(r.top))).size,
        max,
        jeu: l ? (Math.min(...R.map((r) => r.left)) - l.getBoundingClientRect().right) / k : 99,
      };
    },
    [sel, noms, sep, avant, lab] as const,
  );
function juger(v: Vu, n: number, ou: string): void {
  const cache = /\+(\d+)$/.exec(v.texte);
  const montres = NOMS.slice(0, n).filter((x) => v.texte.split(/Avec |, | · /).includes(x)).length;
  expect(v.texte, `${ou} : le maximum qui tient`).toBe(v.max);
  expect(cache ? +cache[1]! : 0, `${ou} : N est le nombre exact de ceux qu’on ne voit pas`).toBe(n - montres);
  expect(v.lignes, `${ou} : une seule ligne`).toBe(1);
  expect(v.droite, `${ou} : aucun prénom coupé`).toBeLessThanOrEqual(v.bord + 0.6);
  expect(v.jeu, `${ou} : 12 pt d’air après le libellé`).toBeGreaterThanOrEqual(11.5);
}

for (const [w, h] of FENETRES)
  test(`la ligne des membres d'un Cercle : autant de prénoms qu'il en tient, de 1 à 12 membres — ${String(w)} × ${String(h)} (C-341)`, async ({
    page,
  }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width: w, height: h });
    await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' });
    for (let n = 1; n <= NOMS.length; n++) {
      const noms = NOMS.slice(0, n);
      await page.evaluate(`${P_}.magasin.membresCercle('n1', ${JSON.stringify(['Moi', ...noms])})`);
      await page.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
      await page.waitForFunction(() => {
        const f = document.getElementById('detailPoster');
        return (
          !!f &&
          !f.hidden &&
          !f.classList.contains('fi-bas') &&
          f.getAnimations().every((a) => a.playState !== 'running')
        );
      });
      await page.waitForTimeout(120);
      // la sonde : la forme du prototype (deux prénoms, puis « +N » moi compris), même quand tout tient
      if (sonde('plus-n-force') && n === 2)
        await page.evaluate(() => {
          document.getElementById('dptQui')!.textContent = 'Avec Lou, Rachel, +1';
        });
      juger(await lire(page, '#dptQui', noms, ', ', 'Avec ', null), n, `« Avec … », ${String(n)} membre(s)`);
      await page.evaluate(() => {
        const b = document.querySelector<HTMLElement>('#dpdTog')!;
        const r = b.getBoundingClientRect();
        for (const t of ['pointerdown', 'pointerup'])
          b.dispatchEvent(
            new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: r.left + 40, clientY: r.top + r.height / 2 }),
          );
      });
      await page.waitForFunction(() => !!document.querySelector('#npMemb .np-val')?.textContent);
      juger(
        await lire(page, '#npMemb .np-val', noms, ' · ', '', '#npMemb .np-lab'),
        n,
        `MEMBRES, ${String(n)} membre(s)`,
      );
      await page.evaluate(`${P_}.fiche().fermer()`);
      await page.waitForTimeout(500);
    }
  });

test('la valeur de MEMBRES change en se traçant quand une personne s’ajoute, jamais d’un coup (C-341, C-279)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' });
  await page.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const b = document.querySelector<HTMLElement>('#dpdTog')!;
    const r = b.getBoundingClientRect();
    for (const t of ['pointerdown', 'pointerup'])
      b.dispatchEvent(
        new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: r.left + 40, clientY: r.top + r.height / 2 }),
      );
  });
  await page.waitForTimeout(800);
  // la sonde : la valeur posée d'un coup (le mouvement réduit)
  if (sonde('membres-sec'))
    await page.evaluate(() => {
      window.matchMedia = ((q: string) => ({
        matches: q.includes('reduce'),
        media: q,
      })) as unknown as typeof matchMedia;
    });
  const vus = (await page.evaluate(`(async () => {
    const out = [];
    ${P_}.magasin.membresCercle('n1', ['Rachel', 'Marion', 'Lou']);
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const v = document.querySelector('#npMemb .np-val');
      const h = v.querySelector('*') ?? v;
      out.push([v.textContent, getComputedStyle(v).clipPath + '|' + getComputedStyle(h).clipPath]);
    }
    return out; })()`)) as Array<[string, string]>;
  const premier = vus.findIndex((x) => x[0].includes('Lou'));
  expect(premier, 'l’ancienne valeur se détrace d’abord').toBeGreaterThan(2);
  expect(vus[premier]![1], 'la neuve commence découpée').not.toBe('none|none');
  expect(vus.at(-1)![0]).toBe('Rachel · Marion · Lou');
});
