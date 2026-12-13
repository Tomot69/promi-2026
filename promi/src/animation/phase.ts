/**
 * CALER UNE ANIMATION SUR UNE AUTRE (le I de PROMI, C-281, C-308, C-169) — par son DÉBUT sur la même chronologie, jamais en recopiant l'instant.
 * Recopier `currentTime` sur une animation qui n'a pas encore commencé (« pending » : son écran vient de paraître) la décale de ce qui reste avant sa
 * première image — mesuré sur la CI : 44 et 47 ms, une image de l'iPhone quand l'ouverture est lourde (C-378). Le début partagé ne dépend d'aucune
 * image. Sans début connu (l'animation de référence en attente elle aussi), l'instant est recopié, comme avant.
 */
export function calerPhase(a: Animation | undefined, sur: Animation | undefined): void {
  if (!a || !sur) return;
  if (sur.startTime != null && a.timeline === sur.timeline) a.startTime = sur.startTime;
  else if (sur.currentTime != null) a.currentTime = sur.currentTime;
}
