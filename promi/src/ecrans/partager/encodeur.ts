/**
 * L'IMAGE DU PARTAGE ENCODÉE HORS DU FIL (lot 6e, risque 7 du lot 6c : « aucune image au-delà de 33 ms pendant la préparation de l'image ») — WebKit
 * encode un PNG de 2160 × 3840 d'un bloc, sur le fil principal (`toBlob` : ≈ 200 ms mesurés sur le Mac). Ici le canevas devient une image
 * (`createImageBitmap`, quelques ms), et un ouvrier la peint sur un `OffscreenCanvas` et l'encode. C-206 : une bascule a un repli au MÊME rendu —
 * sans ouvrier ou sans `OffscreenCanvas`, un ouvrier qui échoue ou se tait 6 s : `toBlob` sur le fil, comme avant. Les mêmes pixels (l'image est
 * opaque : aucun prémultiplié à craindre).
 */
import { horloge } from '../../animation/horloge.ts';

const SOURCE = `onmessage = async (e) => {
  const { id, b } = e.data;
  try {
    const o = new OffscreenCanvas(b.width, b.height);
    o.getContext('2d').drawImage(b, 0, 0);
    b.close();
    postMessage({ id, bl: await o.convertToBlob({ type: 'image/png' }) });
  } catch (err) { postMessage({ id, bl: null }); }
};`;

let ouvrier: Worker | null = null;
let hs = false;
let n = 0;
const attente = new Map<number, (b: Blob | null) => void>();

/** l'ouvrier, s'il peut naître ici ; sinon null (et plus jamais d'essai) */
function lOuvrier(): Worker | null {
  if (ouvrier || hs) return ouvrier;
  try {
    if (
      typeof Worker === 'undefined' ||
      typeof OffscreenCanvas === 'undefined' ||
      typeof createImageBitmap === 'undefined'
    )
      throw new Error('absent');
    ouvrier = new Worker(URL.createObjectURL(new Blob([SOURCE], { type: 'text/javascript' })));
    ouvrier.onmessage = (e: MessageEvent<{ id: number; bl: Blob | null }>) => {
      const f = attente.get(e.data.id);
      attente.delete(e.data.id);
      f?.(e.data.bl);
    };
    ouvrier.onerror = () => {
      hs = true;
      ouvrier?.terminate();
      ouvrier = null;
      for (const [k, f] of attente) {
        attente.delete(k);
        f(null);
      }
    };
  } catch {
    hs = true;
    ouvrier = null;
  }
  return ouvrier;
}

/** combien d'encodages sont passés par le fil principal (le repli) — le juge : zéro quand l'ouvrier est là */
export const encodages = { fil: 0, ouvrier: 0 };

/** le PNG du canevas ; `fini(null)` si rien n'a pu être encodé */
export function encoderPng(c: HTMLCanvasElement, fini: (b: Blob | null) => void): void {
  const repli = (): void => {
    encodages.fil++;
    c.toBlob(fini, 'image/png');
  };
  const w = lOuvrier();
  if (!w) {
    repli();
    return;
  }
  const id = ++n;
  let rendu = false;
  // l'ouvrier se tait : le fil reprend (une seule fois : la suite d'une réponse tardive est ignorée)
  const garde = horloge().minuteur(() => {
    if (rendu) return;
    rendu = true;
    attente.delete(id);
    repli();
  }, 6000);
  attente.set(id, (bl) => {
    if (rendu) return;
    rendu = true;
    horloge().annuleMinuteur(garde);
    if (bl) {
      encodages.ouvrier++;
      fini(bl);
    } else repli();
  });
  createImageBitmap(c).then(
    (b) => {
      w.postMessage({ id, b }, [b]);
    },
    () => {
      attente.get(id)?.(null);
    },
  );
}
