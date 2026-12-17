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

const ECRANS = [
  { nom: 'reglages', proto: `document.getElementById('settingsBtn').click()`, app: 'reglages', masques: [] as Zone[] },
  { nom: 'soutien', proto: `window._soutienPage()`, app: 'soutien', masques: [TOILE_VENTE] },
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
        expect(erreurs).toEqual([]);
      } finally {
        await Promise.all([P.context().close(), A.context().close()]);
      }
    });
