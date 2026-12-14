/** Les textes de l'onboarding, mot pour mot (le prototype v214b, `lot-ONB-V20` ; C-124, C-204 : les mots de Tom). */
export const TEXTES_ONBOARDING = {
  marque: 'Prom',
  marqueI: 'i',
  /** la phrase du prénom : « Toi, c’est [ton prénom] ? » (l'espace avant « ? » est insécable) */
  toi: 'Toi, c’est ',
  fin: '\u00a0?',
  exemplePrenom: 'ton prénom',
  suite: '→',
  suiteAria: 'Suite',
  champAria: 'Ton prénom',
  /** la page de la parole (C-124 ; v152 : « Enchanté. » supprimé) */
  donc: ', donc.',
  quidAvant: 'Quid d’un ',
  promi: 'Promi',
  quidApres: ' à ',
  toiMeme: 'toi-même\u00a0?',
  jeMePromets: 'Je me promets',
  /** la liaison (« de » ou « d’ », selon le premier mot : `elision`) */
  de: 'de ',
  dApostrophe: 'd’',
  /** l'exemple, au caractère près (des espaces insécables : « ne plus dire » et « “je commence lundi” » ne se coupent pas) */
  exempleParole: 'ne\u00a0plus\u00a0dire “je\u00a0commence\u00a0lundi”',
  sous: 'Petite ou grande promesse, elle compte.',
  trace: 'trace pour planter',
  traceAria: 'Trace pour planter',
  // « Promi planté ! » (v146, v148, v149, v150 : les mots de Tom ; C-124)
  planteMot: 'Promi',
  plante: ' planté\u00a0!',
  tonAvant: 'Ton premier ',
  tonApres: ', ta première dalle sur ta Toile. Plus qu’à le tenir.',
  primo: 'Primo,',
  primoSuite: ', c’est ta parole donnée.',
  deuxio: 'Deuxio,',
  deuxioSuite: ', c’est un coup de culot.',
  tertio: 'Tertio,',
  tertioSuite: ', c’est tout cela à la fois, mais à plusieurs.',
  un: ' un ',
  chiche: 'Chiche',
  cercle: 'Cercle',
  promet: 'Tout le monde promet. Toi, tu tiens parole.',
  laSuite: 'La suite ',
  appartient: 't’appartient.',
} as const;
