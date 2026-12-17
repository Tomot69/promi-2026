/**
 * LA PHOTO DU PROFIL, RÉDUITE AVANT D'ÊTRE RANGÉE (Tom, 17 déc. 2026 : « on ne range jamais l'original ») — recadrée au carré, au centre (le visage
 * est rond et s'affiche en `cover`, comme le prototype), 256 px de côté au plus (plus de deux fois le visage des Réglages, 78 pt × 3), en JPEG 0,85 :
 * 20 à 40 Ko. Une image plus petite garde sa taille (jamais agrandie).
 */
export const COTE_PHOTO = 256;
export const QUALITE_PHOTO = 0.85;

/** les cotes du recadrage : le carré central de l'image source, et le côté rendu */
export function recadrage(l: number, h: number, cote = COTE_PHOTO): { sx: number; sy: number; s: number; c: number } {
  const s = Math.min(l, h);
  return { sx: (l - s) / 2, sy: (h - s) / 2, s, c: Math.max(1, Math.min(cote, Math.round(s))) };
}

export async function reduirePhoto(f: Blob, cote = COTE_PHOTO, qualite = QUALITE_PHOTO): Promise<string | null> {
  let im: ImageBitmap;
  try {
    im = await createImageBitmap(f);
  } catch {
    return null;
  }
  const r = recadrage(im.width, im.height, cote);
  const cv = document.createElement('canvas');
  cv.width = cv.height = r.c;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, r.sx, r.sy, r.s, r.s, 0, 0, r.c, r.c);
  im.close();
  return cv.toDataURL('image/jpeg', qualite);
}
