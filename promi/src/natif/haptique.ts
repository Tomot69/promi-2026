/**
 * LE RETOUR HAPTIQUE (E3, C-077 ; le prototype : `window.promiHaptique`, un crochet vide dans Safari ; la preuve Capacitor — validée par Tom sur
 * son iPhone, C-291 — le branche sur le module Haptics : un impact fort quand une parole est tenue). Dans un navigateur : rien.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/** `saisir` (C-370) : une île de la Pelote prise au doigt — un impact léger, comme une icône qu'on soulève sur l'écran d'accueil de l'iPhone */
export type MomentHaptique = 'tenir' | 'saisir';

export function haptique(nom: MomentHaptique): void {
  if (!Capacitor.isNativePlatform()) return;
  if (nom === 'tenir') Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
  else Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
}
