/**
 * C-345 — UN CERCLE REMONTE DANS « RÉCENTS » APRÈS UN MEMBRE, UN MOT, SA DESCRIPTION, SON NOM, UNE PIÈCE JOINTE (dette du portage ; le prototype : `actC`
 * de lot-V181B-RECENTS) — lu sur les cartes de l'Index ; son trait, non (le prototype ne le compte pas).
 */
import { test, expect } from '@playwright/test';
import { vraieApp, images, sonde, stockageCercles, P_ } from './aides.ts';

test('un Cercle remonte en tête de l’Index après un membre, un mot, sa description, son nom, une pièce jointe ; pas après son trait (C-345)', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  // la sonde : l'action d'un Cercle n'est pas datée
  if (sonde('cercle-sans-date'))
    await page.evaluate(() => {
      Date.now = () => 0;
    });
  const tete = async (): Promise<string | null> => {
    await page.evaluate(`${P_}.nav.ouvrir('index')`);
    await images(page, 60);
    const t = await page.evaluate(
      () => document.querySelector<HTMLElement>('#indexList .s4-carte')?.dataset['nk'] ?? null,
    );
    await page.evaluate(`${P_}.index().fermer()`);
    await images(page, 60);
    return t;
  };
  let t = 4e12;
  // une parole agit après le Cercle : elle passe devant
  const parole = async (): Promise<void> => {
    await page.evaluate(
      `(() => { const M = ${P_}.magasin; Date.now = () => ${String((t += 1000))}; const p = M.etat().paroles.find((q) => !q.draft && !q.nuee && q.status !== 'tenu'); M.renommer(p.id, p.title + '.', Date.now()); })()`,
    );
    expect(await tete(), 'une parole vient d’agir : elle est devant').toBe(null);
  };
  const M = `${P_}.magasin`;
  for (const [quoi, code] of [
    ['un membre', `${M}.membresCercle('n1', ['Moi', 'Rachel', 'Zoé'])`],
    ['sa description', `${M}.peaufinerCercle('n1', { note: 'Le menu' })`],
    ['une pièce jointe', `${M}.peaufinerCercle('n1', { fichiers: ['carte.pdf'] })`],
    ['son nom', `${M}.renommerCercle('n1', 'Marseille 2')`],
    ['un mot', `${M}.motCercle('n1', 'Coucou', 'Tom', Date.now())`],
  ] as const) {
    await parole();
    await page.evaluate(
      `(() => { Date.now = () => ${sonde('cercle-sans-date') ? '0' : String((t += 1000))}; ${code}; })()`,
    );
    expect(await tete(), quoi).toBe('n1');
  }
  await parole();
  await page.evaluate(
    `(() => { Date.now = () => ${String((t += 1000))}; ${M}.peaufinerCercle('n1', { trait: 'coule' }); })()`,
  );
  expect(await tete(), 'son trait : non').toBe(null);
});
