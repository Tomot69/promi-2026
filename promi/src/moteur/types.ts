/**
 * Les types du moteur repris (src/moteur/repris/promi-moteur.js, copie octet pour octet du prototype).
 *
 * `MoteurToile` décrit la porte `window.Toile` TELLE QUE LE PROTOTYPE L'EMPLOIE : chaque membre ci-dessous est appelé par app.html
 * (relevé du 20 nov. 2026, `grep -o "Toile\.[a-zA-Z_]*" app.html`). Seule la façade (facade.ts) a le droit de les appeler : un écran
 * ne touche jamais au moteur (ARCHITECTURE.md g ; règle `no-restricted-properties` du lint et dependency-cruiser).
 *
 * Les signatures sont celles du moteur ; ce qui n'est pas encore employé par la vraie app reste typé `(...a: unknown[]) => unknown`
 * et sera précisé par le lot qui s'en sert.
 */

export type CleMonde =
  | 'pixel'
  | 'braille'
  | 'sillons'
  | 'gravure'
  | 'mosaique'
  | 'encre'
  | 'terrazzo'
  | 'touffe'
  | 'esquille'
  | 'bobinette'
  | 'ritournelle'
  | 'madrure'
  | 'halin'
  | 'brouillamini'
  | 'chamade'
  | 'chantourne'
  | 'guingois'
  | 'mascaret'
  | 'ramage'
  | 'volubilis'
  | (string & { readonly __monde?: never });

/** Le monde de plantation d'une dalle : {design, palette, teinte} (`p.monde`). */
export interface MondeDalle {
  m: string;
  p: string;
  h: number;
}

/** Une graine telle que le moteur la passe à `labelOf`. */
export interface GraineMoteur {
  /** 'gray' (une cellule vide), 'promi' (une parole), 'nuee' (un Cercle) */
  kind: string;
  pid?: number | null;
  nuee?: string;
}

export interface EtiquetteDalle {
  who: string | null;
  title: string;
}

type Libre = (...a: unknown[]) => unknown;

/** La porte `window.Toile` du moteur. */
export interface MoteurToile {
  // ── employé par la vraie app depuis L0 ──
  sync(ids: number[]): void;
  setTheme(m: string): void;
  getTheme(): string;
  curWorld(): string;
  setPalette(k: string): void;
  getPalette(): string;
  setHue(d: number): void;
  getHue(): number;
  palettes(): Record<string, { name: string; cols: number[][] }>;
  renderTo(cv: HTMLCanvasElement, ech: number, clair: boolean, o?: { vue?: boolean }): boolean;
  redraw(): void;
  semisNeuf(): boolean;
  mondeCourant(): MondeDalle;
  /** les tons d'une palette, tournés de la teinte (`Toile.tonsDe`) */
  tonsDe(palette: string, teinte: number): number[][];
  /** la couleur que la Toile peint pour la dalle d'une parole (« rgb(r,g,b) »), ou rien — lecture seule */
  colorOf(pid: number): string | null | undefined;
  cle(): number;
  labelsOn?: () => boolean;
  labelOf?: (s: GraineMoteur) => EtiquetteDalle | null;
  // ── le Studio (lot 7a) : l'aperçu vivant d'un monde, sur son propre canevas ──
  /** sème un aperçu du monde `th` sur `cv` (taille `pw × ph` pt ; la densité est celle du canevas) et y garde son état (`cv.__c`) */
  preview(cv: HTMLCanvasElement, th: string, pw: number, ph: number): void;
  /** une image de l'aperçu vivant (une dalle arrive, repart, en boucle) — vrai si elle a été peinte */
  apercuImage(cv: HTMLCanvasElement, now?: number): boolean;
  /** l'aperçu ne vit plus (il ne prépare plus rien) */
  apercuArret(cv: HTMLCanvasElement): void;
  /** v75 — prépare d'avance l'arrivée d'un monde lourd (Ramage, Volubilis), par tranches de `budget` ms ; vrai quand c'est prêt */
  apercuPrepare(cv: HTMLCanvasElement, monde: string, budget: number): boolean;
  /** v89 — Ramage affiché : prépare l'événement tiré d'avance */
  apercuPrepareProchain(cv: HTMLCanvasElement, budget: number): boolean;
  /** compose le semis de l'autre famille (un saut d'une famille à l'autre retrouve un semis préparé) */
  apercuCompose(cv: HTMLCanvasElement, monde: string): unknown;
  /** l'aperçu passe au monde `w` : mêmes graines dans la même famille de semis, ressemé sinon */
  repaintWorld(cv: HTMLCanvasElement, w: string): void;
  /** les cellules vides de l'aperçu prennent les gris du thème */
  reGrayStudio(cv: HTMLCanvasElement): void;
  /** la vue et la densité de la Toile */
  vue(): { s: number; ox: number; oy: number; dpr: number };
  // ── l'inventaire du prototype, à préciser lot par lot ──
  dalleAbs: Libre;
  dalleTrame: Libre;
  cols: Libre;
  addPromi: Libre;
  reserve: Libre;
  voisines: Libre;
  dalleAvenir: Libre;
  vueVers: Libre;
  voisinesBande: Libre;
  shapeOf: Libre;
  repaint: Libre;
  hit: Libre;
  addNuee: Libre;
  refigeCouleurs: Libre;
  fondToile: Libre;
  taille: Libre;
  scale: Libre;
  resetView: Libre;
  reGray: Libre;
  fingers: Libre;
  ecarte: Libre;
  dalleGeneree: Libre;
  curTheme: Libre;
  applyReserve: Libre;
  addMember: Libre;
  vu: Libre;
  mauve: Libre;
}

/** Les fonctions `window.Toile_*` du moteur (lecture et commandes de bas niveau). */
export interface MoteurFonctions {
  Toile_resize(): void;
  Toile_state(): { running: boolean; qt: number; theme: string };
  Toile_lecture(): {
    W: number;
    H: number;
    vue: { s: number; ox: number; oy: number };
    cible: { s: number; ox: number; oy: number } | null;
    graines: Array<{ pid: number | null; x: number; y: number; w: number; kind: string }>;
  };
  Toile_graines(): Array<[number | null, number, number, string]>;
  Toile_liven: Libre;
  Toile_cellules: Libre;
  Toile_recadre: Libre;
  Toile_vueLue: Libre;
  Toile_autoView: Libre;
  Toile_previewLive: Libre;
  Toile_probe: Libre;
}
