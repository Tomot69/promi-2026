/**
 * LOT 6c — L'ÉCRAN PARTAGER COMPARÉ AU PIXEL À CELUI DU PROTOTYPE (clair et sombre, les trois sujets) — l'image elle-même est jugée par partager.spec
 * (ses dalles respirent ; ses coins, son grain et son bord changent par décision de Tom), elle est exceptée ici.
 * ÉCARTS NOMMÉS : la matière de l'image ; le R, dont la phase du clignotement se fige avec les animations (GEL, des deux côtés).
 */
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deuxPilotes, ecart, images, masquerFiche, sonde, stockageFiches, P_, type Zone } from './aides.ts';

const RES = join(import.meta.dirname, 'resultats', 'partager');
const IMAGE: Zone = [36, 111, 318, 564];
/** le R : sa phase (pleine ou 0,5) dépend de l'instant où les animations se figent ; sa couleur, sa place, sa phase : partager.spec */
const LE_R: Zone = [204, 50, 60, 40];

// C-400 (18 déc. 2026) : rouge puis vert sur la CI (C-378 ; 18dfe82 en clair, 499 pixels du X, 312–336 × 59–81) — le X du PROTOTYPE,
// reposé par sa veille de 400 ms (lot-V157-CROIX) : capturé avant qu'elle ne le repose, un pixel plus bas. Les deux thèmes en quarantaine
// déclarée (@dette) : le défaut tombe dans l'un ou l'autre.
for (const theme of ['clair', 'sombre'] as const)
  test(`l’écran Partager, comme le prototype, les trois sujets — ${theme}`, { tag: '@dette' }, async ({ browser }) => {
    test.setTimeout(300000);
    const { P, A, erreurs } = await deuxPilotes(browser, {
      ...stockageFiches(true),
      promi_prenom: 'Tom',
      promi_theme: theme === 'clair' ? 'light' : 'dark',
    });
    try {
      if (sonde('partage-decale')) await A.addStyleTag({ content: '#shInviteBtn{translate:0 3px}' });
      await P.evaluate('openShare()');
      await A.evaluate(`${P_}.nav.ouvrir('partager')`);
      const pose = async (): Promise<void> => {
        for (let i = 0; i < 6; i++) await Promise.all([images(P, 40), images(A, 40)]);
      };
      await pose();
      mkdirSync(RES, { recursive: true });
      const dv = await P.evaluate(() => {
        const r = document.getElementById('device')!.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
      // C-378 : le X du PROTOTYPE se repose par une veille (lot-V157-CROIX, toutes les 400 ms) — la CI l'a capturé trois fois un pixel de l'appareil
      // plus bas (0,33 pt, l'image de l'échec relue le 14 déc. ; celui de l'app à sa place) : on attend qu'il ne bouge plus (deux relevés séparés de
      // 30 images, cinq essais au plus)
      const xProto = (): Promise<string> =>
        P.evaluate(() =>
          [...document.querySelectorAll('#shareScreen .closeb, #shareScreen .closeb *')]
            .map((e) => {
              const r = e.getBoundingClientRect();
              return [r.left, r.top, r.width, r.height].map((v) => v.toFixed(2)).join(',');
            })
            .join('|'),
        );
      const juger = async (nom: string): Promise<void> => {
        for (let k = 0, a = await xProto(); k < 5; k++) {
          await images(P, 30);
          const b = await xProto();
          if (b === a) break;
          a = b;
        }
        const ip = masquerFiche(await P.screenshot({ clip: dv }), [IMAGE, LE_R], 0);
        const ia = masquerFiche(await A.screenshot(), [IMAGE, LE_R], 0);
        writeFileSync(join(RES, `${theme}-${nom}-prototype.png`), ip);
        writeFileSync(join(RES, `${theme}-${nom}-app.png`), ia);
        const e = ecart(ip, ia);
        // C-378 : l'image d'un échec est gardée sous un nom à part (le rejeu, vert, écrasait la sienne : la CI ne montrait rien)
        if (e.n) {
          const u = String(Date.now() % 1e6);
          writeFileSync(join(RES, `${theme}-${nom}-ECHEC-${u}-prototype.png`), ip);
          writeFileSync(join(RES, `${theme}-${nom}-ECHEC-${u}-app.png`), ia);
        }
        expect({ n: e.n, boite: e.boite }, `${nom} (bords lissés : ${String(e.bords)})`).toEqual({ n: 0, boite: null });
      };
      await juger('toile');
      for (const [mode, rang] of [
        ['mosaic', 1],
        ['pelote', 2],
      ] as const) {
        await P.evaluate((m) => {
          document.querySelector<HTMLElement>(`#shMode button[data-mode="${m}"]`)!.click();
        }, mode);
        await A.evaluate((k) => {
          const t = (s: string, i = 0): void => {
            const b = document.querySelectorAll<HTMLElement>(s)[i]!;
            const r = b.getBoundingClientRect();
            for (const q of ['pointerdown', 'pointerup'])
              b.dispatchEvent(
                new PointerEvent(q, { bubbles: true, pointerId: 3, clientX: r.left + 9, clientY: r.top + 9 }),
              );
          };
          t('#shcPeaufiner');
          t('#shcPile .sujets .sh-p', k);
          t('#shcPeaufiner');
        }, rang);
        await pose();
        await juger(mode);
      }
      expect(erreurs).toEqual([]);
    } finally {
      await Promise.all([P.context().close(), A.context().close()]);
    }
  });
