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
  // lot 8b (C-090, décision de Tom du 17 déc. 2026) : le prix, 49 € / an — la zone du prix et le texte du bouton d'adhésion sont exceptés (le prototype
  // figé dit 39 €), et jugés plus bas contre le texte décidé ; le reste de l'écran au pixel
  { nom: 'ma-parole', proto: `ouvreCercle()`, app: 'offre', masques: [TOILE_VENTE], prix: true },
  // lot 8b : les pages des rangées, par le vrai chemin (les Réglages, puis la rangée)
  ...(
    [
      ['legal-cgu', 'cguCard', 'conditions'],
      ['legal-pol', 'polCard', 'politique'],
      ['a-propos', 'aboutCard', 'aPropos'],
      ['vie-privee', 'privCard', 'viePrivee'],
      ['notifications', 'notifCard', 'notifications'],
    ] as const
  ).map(([nom, carte, app]) => ({
    nom,
    proto: `document.getElementById('settingsBtn').click()`,
    puis: `document.getElementById('${carte}').click()`,
    app,
    masques: [] as Zone[],
  })),
] as const;

/** la zone du prix (le prototype : `.pc-prix`, et le texte de `#buyYear` ; l'app : `.mp-prix`, `#mpOption span`), en pt de l'appareil, 2 pt autour */
const ZONES_PRIX = (sels: readonly string[]): string => `(() => {
  const d = (document.getElementById('device') ?? document.querySelector('.device')).getBoundingClientRect();
  const k = d.width / 390;
  return ${JSON.stringify(sels)}.map((s) => document.querySelector(s)).filter(Boolean).map((e) => {
    const r = e.getBoundingClientRect();
    return [(r.left - d.left) / k - 2, (r.top - d.top) / k - 2, r.width / k + 4, r.height / k + 4];
  });
})()`;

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
        const masques: Zone[] = [...E.masques];
        if ('prix' in E) {
          masques.push(...((await P.evaluate(ZONES_PRIX(['#pcCadre .pc-prix', '#buyYear span']))) as Zone[]));
          masques.push(...((await A.evaluate(ZONES_PRIX(['.ecran-maparole .mp-prix', '#mpOption span']))) as Zone[]));
          // le texte décidé par Tom (src/metier/ma-parole.ts), dans l'app
          expect(
            await A.evaluate(() => [
              document.querySelector('.ecran-maparole .mp-prix b')?.textContent,
              document.querySelector('.ecran-maparole .mp-prix i')?.textContent,
              document.querySelector('#mpEssai .mp-lb')?.textContent,
              document.querySelector('#mpOption span')?.textContent,
            ]),
          ).toEqual([
            '49 € / AN',
            'soit 4,08\u00a0€/\u2060mois',
            'Essayer 14 jours',
            'Bon, allez d’accord — 49\u00a0€ / an',
          ]);
        }
        const ip = masquerFiche(await P.screenshot({ clip: dv }), masques, 0);
        const ia = masquerFiche(await A.screenshot(), masques, 0);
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
        // À propos défilé (les crédits), puis la licence d'Atkinson dépliée — la dernière ligne exceptée : le prototype y écrit « Promi · [object
        // Object] » (écart nommé « version-a-propos »), l'app « Promi · » et sa version, jugée plus bas
        if (E.nom === 'a-propos')
          for (const [pas, ouvrir] of [
            [1250, false],
            [1700, true],
          ] as const) {
            for (const pg of [P, A])
              await pg.evaluate(
                ([y, o]) => {
                  const s = document.querySelector('#aboutScreen .v16-corps')!;
                  if (o) (s.querySelector('details') as HTMLDetailsElement).open = true;
                  s.scrollTop = y;
                },
                [pas, ouvrir] as const,
              );
            for (let i = 0; i < 4; i++) await Promise.all([images(P, 40), images(A, 40)]);
            const v = [
              ...((await P.evaluate(ZONES_PRIX(['#aboutScreen .v16-version']))) as Zone[]),
              ...((await A.evaluate(ZONES_PRIX(['#aboutScreen .v16-version']))) as Zone[]),
            ];
            const p2 = masquerFiche(await P.screenshot({ clip: dv }), v, 0);
            const a2 = masquerFiche(await A.screenshot(), v, 0);
            writeFileSync(join(RES, `${theme}-a-propos-${String(pas)}-prototype.png`), p2);
            writeFileSync(join(RES, `${theme}-a-propos-${String(pas)}-app.png`), a2);
            const e2 = ecart(p2, a2);
            expect({ n: e2.n, boite: e2.boite }, `À propos défilé de ${String(pas)}`).toEqual({ n: 0, boite: null });
          }
        if (E.nom === 'a-propos')
          expect(await A.evaluate(() => document.querySelector('#aboutScreen .v16-version')?.textContent)).toMatch(
            /^Promi · [0-9a-f]{7}/,
          );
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
