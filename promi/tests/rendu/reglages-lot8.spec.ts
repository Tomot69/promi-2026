/**
 * LOT 8 — LES RÉGLAGES, SOUTENIR ET « MA PAROLE ! » COMPARÉS AU PIXEL À CEUX DU PROTOTYPE (clair et sombre), par le protocole de banc_rendu
 * (`deuxPilotes` : hasard imposé, horloge figée, animations gelées des deux côtés).
 * ÉCARTS NOMMÉS : la matière de la Toile de vente (ses poses sont tirées à chaque ouverture, ses dalles respirent : la boîte qui la porte, son trait
 * et sa place restent jugés autour d'elle).
 */
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deuxPilotes, ecart, images, masquerFiche, sonde, stockageFiches, P_, type Zone } from './aides.ts';

const RES = join(import.meta.dirname, 'resultats', 'lot8');
/** la matière de la Toile de vente (Soutenir, « Ma Parole ! ») : 22 / 116, 346 × 188 — son trait de 2 pt, autour, reste jugé */
const TOILE_VENTE: Zone = [22, 116, 346, 188];
/** le « S » de RÉGLAGES (C-281) : sa phase (pleine ou 0,5) dépend de l'instant où les animations se figent — le même écart nommé que le « R » de
 * Partager (partager-identite.spec) ; sa couleur, sa place et son clignotement sont jugés à part, plus bas */
const LE_S: Zone = [222, 50, 36, 40];
/** le visage et son ombre portée (156 / 176, 78 × 78, l'ombre 0 6 20) : le flou de l'ombre se rastérise de 1 à 4 niveaux autrement — en anneaux —
 * selon la couche qui défile (le prototype fait défiler l'écran lui-même, l'app une colonne) ; tout le reste du visage est jugé sur ses styles
 * calculés, contre ceux du prototype, plus bas */
const LE_VISAGE: Zone = [146, 166, 100, 110];

const ECRANS = [
  {
    nom: 'reglages',
    proto: `document.getElementById('settingsBtn').click()`,
    app: 'reglages',
    masques: [LE_S, LE_VISAGE] as Zone[],
  },
  // le vrai chemin : les Réglages, puis la rangée (l'encart de la page est posé au passage ; `_soutienPage()` seul ne le pose pas)
  {
    nom: 'soutien',
    proto: `document.getElementById('settingsBtn').click()`,
    puis: `document.getElementById('soutienCard').click()`,
    app: 'soutien',
    masques: [TOILE_VENTE],
  },
  { nom: 'ma-parole', proto: `ouvreCercle()`, app: 'offre', masques: [TOILE_VENTE] },
] as const;

for (const theme of ['clair', 'sombre'] as const)
  for (const E of ECRANS)
    test(`lot 8 — un écran des Réglages, au pixel comme le prototype : ${E.nom} — ${theme}`, async ({ browser }) => {
      test.setTimeout(300000);
      const { P, A, erreurs } = await deuxPilotes(browser, {
        ...stockageFiches(true),
        promi_prenom: 'Tom',
        promi_theme: theme === 'clair' ? 'light' : 'dark',
      });
      try {
        if (sonde('lot8-decale')) await A.addStyleTag({ content: '.ecran-liste .enh{translate:0 2px}' });
        await P.evaluate(E.proto);
        if ('puis' in E) {
          for (let i = 0; i < 4; i++) await images(P, 40);
          await P.evaluate(E.puis);
        }
        await A.evaluate(`${P_}.nav.ouvrir('${E.app}')`);
        for (let i = 0; i < 8; i++) await Promise.all([images(P, 40), images(A, 40)]);
        mkdirSync(RES, { recursive: true });
        const dv = await P.evaluate(() => {
          const r = document.getElementById('device')!.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        });
        const ip = masquerFiche(await P.screenshot({ clip: dv }), [...E.masques], 0);
        const ia = masquerFiche(await A.screenshot(), [...E.masques], 0);
        writeFileSync(join(RES, `${theme}-${E.nom}-prototype.png`), ip);
        writeFileSync(join(RES, `${theme}-${E.nom}-app.png`), ia);
        const e = ecart(ip, ia);
        if (e.n) {
          const u = String(Date.now() % 1e6);
          writeFileSync(join(RES, `${theme}-${E.nom}-ECHEC-${u}-prototype.png`), ip);
          writeFileSync(join(RES, `${theme}-${E.nom}-ECHEC-${u}-app.png`), ia);
        }
        expect({ n: e.n, boite: e.boite }, `${E.nom} (bords lissés : ${String(e.bords)})`).toEqual({
          n: 0,
          boite: null,
        });
        // le visage masqué plus haut : ses styles, les mêmes que ceux du prototype
        if (E.nom === 'reglages') {
          const styles = (pg: typeof P): Promise<string[]> =>
            pg.evaluate(() => {
              const v = document.querySelector('#settingsScreen .prof-ava')!;
              const c = getComputedStyle(v);
              const r = v.getBoundingClientRect();
              const d = (document.getElementById('device') ??
                document.querySelector('.device'))!.getBoundingClientRect();
              return [
                c.backgroundImage,
                c.boxShadow,
                c.borderRadius,
                c.width,
                c.height,
                String(r.left - d.left),
                String(r.top - d.top),
              ];
            });
          expect(await styles(A)).toEqual(await styles(P));
        }
        // le « S » masqué plus haut : dans l'app, le bleu exact #82AEF8, et la règle de son clignotement (`promiBlink`, celle du prototype) —
        // lue dans la feuille : le banc fige les animations (`GEL`)
        if (E.nom === 'reglages')
          expect(
            await A.evaluate(() => {
              const s = document.querySelector('#settingsScreen .enh-t .ti-x');
              if (!s) return null;
              let regle = false;
              const voir = (L: CSSRuleList): void => {
                for (const r of L) {
                  if (r instanceof CSSStyleRule && s.matches(r.selectorText) && r.style.animationName === 'promiBlink')
                    regle = true;
                  if (r instanceof CSSMediaRule || r instanceof CSSSupportsRule) voir(r.cssRules);
                }
              };
              for (const f of document.styleSheets) voir(f.cssRules);
              return [getComputedStyle(s).color, regle];
            }),
          ).toEqual(['rgb(130, 174, 248)', true]);
        expect(erreurs).toEqual([]);
      } finally {
        await Promise.all([P.context().close(), A.context().close()]);
      }
    });
