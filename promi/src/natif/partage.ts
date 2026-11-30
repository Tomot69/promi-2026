/**
 * LA FEUILLE DE PARTAGE DE L'iPHONE (lot 6c) — ouverte dans le geste du doigt, jamais ailleurs. Sur l'appareil : notre module natif (`Partage.swift`) écrit
 * l'image dans un dossier temporaire, ouvre la feuille du système, et efface le dossier quand elle se referme. Dans un navigateur : sa feuille à lui si elle
 * prend un fichier, sinon un téléchargement.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface ModulePartage {
  image(o: { png: string; nom: string }): Promise<{ partagee: boolean; restes: number }>;
  texte(o: { titre: string; texte: string; url: string }): Promise<{ partagee: boolean }>;
}
const Natif = registerPlugin<ModulePartage>('Partage');

/** l'image (PNG, en base 64 sans en-tête) */
export function partagerImage(png: string, nom = 'mon-promi.png'): void {
  if (Capacitor.isNativePlatform()) {
    Natif.image({ png, nom }).catch(() => undefined);
    return;
  }
  const octets = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const f = new File([octets], nom, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [f] })) {
      navigator.share({ files: [f], title: 'Mon Promi' }).catch(() => undefined);
      return;
    }
  } catch {
    /* pas de feuille : le téléchargement */
  }
  const u = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = u;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(u);
}
export function partagerTexte(o: { titre: string; texte: string; url: string }, sinon: () => void): void {
  if (Capacitor.isNativePlatform()) {
    Natif.texte(o).catch(() => undefined);
    return;
  }
  try {
    if (typeof navigator.share === 'function') {
      navigator.share({ title: o.titre, text: o.texte, url: o.url }).catch(() => undefined);
      return;
    }
  } catch {
    /* rien */
  }
  sinon();
}
