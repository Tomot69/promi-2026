/**
 * LOT 8 — LES CAPITALES ACCENTUÉES (PromiLate n'a ni « É » ni « À » : la lettre et son apostrophe en accent — le prototype, v35 pour l'É, v166
 * C-203 §3.1 pour le À) PROUVÉES AU PIXEL contre celles du prototype : huit tailles, deux thèmes. Chaque côté compose avec son propre balisage
 * et sa propre feuille (le prototype : `.v35-e`, `.v35-acc`, `.gd-grave` ; l'app : `composerCapitales`, `.cap-acc`, `.cap-signe`), posés à la
 * MÊME place de la page des deux côtés — la composition se juge seule, hors de l'arrondi au 1/64 de pixel qu'apporte la place d'un titre dans
 * son écran.
 */
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deuxPilotes, ecart, images, sonde, stockageFiches } from './aides.ts';

const RES = join(import.meta.dirname, 'resultats', 'capitales');
const TAILLES = [12, 15, 19, 22, 25, 29.5, 32, 42];
const MOTS = ['Réglages', 'À propos'];

async function poser(pg: Page, app: boolean, encre: string, fond: string): Promise<void> {
  await pg.evaluate(
    ([app, encre, fond, TAILLES, MOTS, sondeAcc]: [boolean, string, string, number[], string[], boolean]) => {
      const c = document.createElement('div');
      c.id = 'capitalesBanc';
      c.className = app ? 'ecran-liste' : '';
      c.setAttribute(
        'style',
        `position:fixed;left:0;top:0;width:430px;height:932px;z-index:2147483647;background:${fond};overflow:hidden;inset:auto;display:block`,
      );
      TAILLES.forEach((t, i) => {
        MOTS.forEach((m, j) => {
          const d = document.createElement('div');
          d.setAttribute(
            'style',
            `position:absolute;left:${String(20 + j * 200)}px;top:${String(20 + i * 100)}px;white-space:nowrap;font:400 ${String(t)}px/1.06em PromiLate,Gilbert,system-ui,sans-serif;text-transform:uppercase;color:${encre};-webkit-text-fill-color:${encre}`,
          );
          if (app) {
            (
              window as unknown as { __promi: { capitales: (e: HTMLElement, c: string, l: string) => void } }
            ).__promi.capitales(d, m, m);
          } else
            for (const ch of m) {
              if (ch !== 'é' && ch !== 'À') {
                d.appendChild(document.createTextNode(ch));
                continue;
              }
              const s = document.createElement('span');
              s.className = ch === 'À' ? 'v35-e gd-agr' : 'v35-e';
              s.textContent = ch === 'À' ? 'A' : 'E';
              const a = document.createElement('span');
              a.className = ch === 'À' ? 'v35-acc gd-grave' : 'v35-acc';
              a.textContent = '’';
              s.appendChild(a);
              d.appendChild(s);
            }
          c.appendChild(d);
        });
      });
      if (!app) {
        // la feuille du prototype pour le À de son guide (`#guide #guidePhrase .gd-reste .gd-grave`) : la même règle, hors du guide
        const st = document.createElement('style');
        st.textContent = '#capitalesBanc .gd-grave{top:-.06em;transform:translateX(-70%) scaleX(-1)}';
        document.head.appendChild(st);
      }
      if (app && sondeAcc) for (const a of c.querySelectorAll<HTMLElement>('.cap-signe')) a.style.top = '-0.25em';
      document.body.appendChild(c);
    },
    [app, encre, fond, TAILLES, MOTS, app && sonde('capitale-accent')] as [
      boolean,
      string,
      string,
      number[],
      string[],
      boolean,
    ],
  );
}

for (const theme of ['clair', 'sombre'] as const)
  test(`les capitales accentuées É et À, comme le prototype, huit tailles — ${theme}`, async ({ browser }) => {
    test.setTimeout(240000);
    const { P, A, erreurs } = await deuxPilotes(browser, {
      ...stockageFiches(false),
      promi_prenom: 'Tom',
      promi_theme: theme === 'clair' ? 'light' : 'dark',
    });
    try {
      const encre = theme === 'clair' ? '#201908' : '#F7F0DE';
      const fond = theme === 'clair' ? '#F7F0DE' : '#050302';
      await poser(P, false, encre, fond);
      await poser(A, true, encre, fond);
      for (let i = 0; i < 3; i++) await Promise.all([images(P, 20), images(A, 20)]);
      const clip = { x: 0, y: 0, width: 390, height: 844 };
      const ip = await P.screenshot({ clip });
      const ia = await A.screenshot({ clip });
      mkdirSync(RES, { recursive: true });
      writeFileSync(join(RES, `${theme}-prototype.png`), ip);
      writeFileSync(join(RES, `${theme}-app.png`), ia);
      const e = ecart(ip, ia);
      expect({ n: e.n, boite: e.boite }, `capitales (bords lissés : ${String(e.bords)})`).toEqual({
        n: 0,
        boite: null,
      });
      expect(erreurs).toEqual([]);
    } finally {
      await Promise.all([P.context().close(), A.context().close()]);
    }
  });
