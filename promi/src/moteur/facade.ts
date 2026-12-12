/**
 * LA FAÇADE DU MOTEUR — le SEUL endroit de l'app qui parle au moteur repris (src/moteur/repris/promi-moteur.js, copie octet pour octet
 * du prototype). Un écran ne touche jamais `window.Toile` : il appelle la façade. (Règle de la vraie app ; lint et dependency-cruiser.)
 *
 * Le contrat du moteur, relevé sur le prototype (eslint no-undef sur le moteur, 20 nov. 2026) — ce qu'il lit de la page :
 *  · un canevas `#toileCv` dans `#stage`, dans `#device` (sa taille est celle de son parent ; `#device.light` = le thème clair) ;
 *  · `promises` (les paroles, au format du prototype), `NUE` (les Cercles), `NUEDALLE`, `USER.seed` (la graine, `promi_graine`),
 *    `saveState()` (il l'appelle quand il a noté la place d'une dalle), et la clé `promi_nueplace` du stockage ;
 *  · deux questions à l'app : `Toile.labelsOn()` (le texte sur les dalles ?) et `Toile.labelOf(graine)` (quel texte ?).
 * La façade pose tout cela depuis le magasin, charge le moteur, et rend les places qu'il a notées au magasin (`noterPlaces`).
 */
import moteurSource from './repris/promi-moteur.js?raw';
import type { Etat, Parole } from '../donnees/schema.ts';
import { horloge } from '../animation/horloge.ts';
import type { Magasin } from '../etat/magasin.ts';
import type { EtiquetteDalle, GraineMoteur, MondeDalle, MoteurFonctions, MoteurToile } from './types.ts';

type Fenetre = Window & Record<string, unknown> & Partial<MoteurFonctions> & { Toile?: MoteurToile };

const w = window as unknown as Fenetre;

/**
 * C-132 (v146, `lot-V146-FICHE` du prototype) : LES DALLES QUE MONTRENT LA FICHE ET LA PAGE + SONT RENDUES COMME EN SOMBRE — elles vivent sur un
 * corps sombre dans les deux thèmes, et le moteur lit le thème à chaque rendu (l'encre de Touffe, la dalle neutre d'Ingénu, les gris). Le moteur
 * lit `_shThemeOverride` le temps de l'appel (`isLightM`), et rien d'autre : la Toile de l'accueil, peinte dans sa propre image, n'est pas touchée.
 */
function enSombre<T>(f: () => T): T {
  const x = window as unknown as { _shThemeOverride?: boolean | null };
  const av = x._shThemeOverride;
  x._shThemeOverride = false;
  try {
    return f();
  } finally {
    x._shThemeOverride = av === undefined ? null : av;
  }
}

/** Une parole telle que le moteur la lit : les champs du prototype, à plat. Objet vivant : le moteur y note `place`. */
type ParoleMoteur = Record<string, unknown> & { id: number; draft?: boolean };

function versMoteur(p: Parole): ParoleMoteur {
  const { suite, ...connus } = p;
  return { ...connus, ...(suite ?? {}) };
}

export interface Facade {
  /** pose l'hôte du moteur dans `conteneur`, puis charge le moteur (une seule fois) */
  monter(conteneur: HTMLElement): void;
  /** donne au moteur les paroles du magasin et les plante (`Toile.sync`) */
  planterTout(): void;
  /**
   * redonne au moteur l'état du magasin (ses globales : `promises`, `NUE`…) sans rien planter : le moteur lit les paroles à chaque image (le titre
   * écrit sur une dalle, sa clé de plantation, son état) — après chaque écriture, il lit celles du magasin
   */
  rafraichir(): void;
  choisirMonde(monde: string): void;
  choisirPalette(palette: string, teinte: number): void;
  appliquerTheme(theme: 'clair' | 'sombre'): void;
  mondes(): string[];
  mondeCourant(): MondeDalle;
  /** les tons de la palette du Studio (le monde courant), en hexadécimal majuscule — l'outil de dessin (le prototype : `palette()` de lot-V132-DESSIN) */
  tonsStudio(): string[];
  /**
   * LA COULEUR d'une parole plantée (Peaufiner ; `rgbDe` de lot-CERCLE-COULEUR), en hexadécimal majuscule : la couleur choisie, sinon le ton
   * figé de sa dalle dans la palette de SA plantation (`p.monde`), ou, si la dalle a une nuance (`lit`), la couleur que la Toile peint ;
   * sans dalle figée, rien (« au hasard »)
   */
  couleurDalle(p: {
    id: number;
    dalle?: { ci: number; lit: number; rgb?: number[] };
    monde?: MondeDalle;
  }): string | null;
  /** la Toile entière, rendue à l'échelle `ech` (banc de rendu, partage) */
  rendre(
    cv: HTMLCanvasElement,
    ech: number,
    clair: boolean,
    vue?: boolean,
    /** l'image partagée : avec ou sans titres, les paroles masquées (leur titre ne paraît pas) */
    partage?: { labels: boolean; masques: Readonly<Record<string, true>> },
  ): boolean;
  /** la taille de la Toile à l'écran (pt), pour cadrer une image qui la montre */
  tailleToile(): { l: number; h: number };
  lecture(): ReturnType<MoteurFonctions['Toile_lecture']>;
  redessiner(): void;
  /** le recadrage du moteur (le symbole « recadrer » de l'accueil, le double toucher) */
  recadrer(): void;
  /** le frémissement de toute la Toile (`liven`) : 1,5 s après le chargement et à chaque retour sur l'accueil (le prototype, app.html
   * ≈ l. 7271, 3402, 7408, 10109) — il fait aussi finir aux graines leur chemin vers leur place (le relâchement s'arrête à 0,6 pt) */
  fremir(): void;
  /** l'hôte du moteur (`#device`) : l'accueil y pose son plateau et sa barre */
  appareil(): HTMLElement;
  /** la dalle sous un point de la Toile (en pt de l'écran) : une parole, un Cercle, ou rien (`Toile.hit`, lecture seule) */
  toucher(x: number, y: number): DalleTouchee | null;
  /** la vue de la Toile (zoom, décalage) ; et si elle appartient à la main (pincée ou glissée) plutôt qu'au cadrage automatique */
  vue(): { s: number; ox: number; oy: number };
  vueALaMain(): boolean;
  /**
   * LA DALLE QUE LA PAROLE QU'ON ÉCRIT AURA (C-241, v182a : `Toile.dalleAvenir`, lecture seule) — rendue pour tenir dans `tw × th` px,
   * gardée tant que les paroles, le monde et la palette ne changent pas ; sur une Toile faite de ses paroles, le titre et la personne
   * comptent (C-062). La page + la pose en haut, 1:1 (`poserUn`). Rien, si le moteur ne peut pas la calculer.
   */
  dalleAvenir(
    id: number,
    tw: number,
    th: number,
    a: { chiche: boolean; title: string; who: string },
  ): HTMLCanvasElement | null;
  /**
   * rend la dalle de la parole `id` et la pose dans la boîte (x, y, w, h) des coordonnées courantes, 1:1, centrée (`_poseDalle` du moteur ;
   * `rampe` : la teinte de la nature, Q30, peinte par le moteur). Rend ce qui a VRAIMENT été peint.
   */
  poserDalle(
    g: CanvasRenderingContext2D,
    id: number,
    x: number,
    y: number,
    w: number,
    h: number,
    o: { rampe?: { cols: number[][]; haut: number }; courant?: number; monde?: MondeDalle },
    /** le thème de l'appareil (une carte d'Index : le prototype ne force pas le sombre) — sinon la dalle d'une fiche, toujours sombre (C-132) */
    themeAppareil?: boolean,
  ): { x: number; y: number; w: number; h: number } | null;
  /**
   * le Lab MOYEN de la dalle `id` rendue dans le monde `monde`, tel que le moteur le DÉCLARE (`__dalleInfo.lab`, jamais relu en pixels :
   * redteam_decoupe) — « La dalle d'origine » le compare au champ (Q365, lot-V118-ORIGINE)
   */
  labDalle(id: number, monde: MondeDalle): [number, number, number] | null;
  /**
   * LA DALLE D'UNE ÎLE DE LA PELOTE (lot 6 ; `dalleDe` et `dalleLisible` de lot-AURA-PELOTE) : la dalle `id` rendue à l'échelle 1 dans le monde de SA
   * plantation (`monde`), avec ses pixels (`donnees`, la Pelote en tisse une fourrure) et ce que le moteur en DÉCLARE (`__dalleInfo` : son Lab moyen,
   * ce qu'elle remplit) ; `rampe` (Ingénu : la clarté remappée sur la rampe de sa nature) ou `decale` (le chantier 59 : la teinte qui cède) peints
   * par le moteur. Dans le thème de l'appareil. Rien, si le moteur ne la rend pas.
   */
  dalleIle(
    id: number,
    monde: MondeDalle | undefined,
    o?: { rampe?: { cols: number[][]; haut: number }; decale?: { a: number; b: number } },
  ): (HTMLCanvasElement & { __dalleInfo?: { lab?: number[]; plein?: number } }) | null;
  /** les tons de la palette du Studio, tournés de la teinte (`Toile.cols()`) : des triplets RGB — la Pelote les lit tels quels */
  tonsPelote(): number[][];
  /** R3 : un écran qui vit (la Pelote) couvre la Toile — elle ne dessine plus rien (le moteur s'arrête quand `#stage` n'est plus affiché) ; découverte,
   *  elle se repeint */
  couvrirToile(couverte: boolean): void;
  /** la clé de la palette du Studio (`Toile.getPalette()`) */
  paletteCourante(): string;
  /**
   * la CLARTÉ moyenne (luminance 0–255) de la dalle `id` rendue pour tenir dans `tw × th` px (`_rendDalle`, le cache du moteur), telle que le
   * moteur la DÉCLARE (`__dalleInfo.lum`, jamais relue en pixels : redteam_decoupe) — le champ d'une carte d'Index lui cède (Q93, `champCede`)
   */
  /**
   * la dalle `id` rendue pour tenir dans `tw × th` px (`_rendDalle`, le cache du moteur), dans le thème de l'appareil, et sa clarté DÉCLARÉE
   * (`__dalleInfo.lum`) — la petite Toile d'un Cercle, la dalle d'un bandeau du Fil (posée 1:1 par `poserUn`)
   */
  rendreDalle(
    id: number,
    tw: number,
    th: number,
    o?: { rampe?: { cols: number[][]; haut: number }; monde?: MondeDalle },
  ): { cv: HTMLCanvasElement; lum: number | null } | null;
  clarteDalle(
    id: number,
    tw: number,
    th: number,
    o: { rampe?: { cols: number[][]; haut: number } },
    themeAppareil?: boolean,
  ): number | null;
  /** la cellule de la dalle `id` ne touche pas le bord de la Toile (sa dalle est entière) — `Toile.dalleAbs`, `Toile.taille` */
  dalleEntiere(id: number): boolean;
  /** pose un canevas 1:1, centré sur (cx, cy) des coordonnées courantes du contexte (`_poseUn` du moteur) */
  poserUn(g: CanvasRenderingContext2D, cv: HTMLCanvasElement, cx: number, cy: number): void;
  /** C-237 : la parole plantée donnée au moteur (`Toile.addPromi`) — sa cellule grandit sous la page qui s'en va */
  planterUne(id: number): void;
  /** C-306 : le Cercle créé donné au moteur (`Toile.addNuee`, puis `sync` : le prototype, `#addNuee`) */
  planterCercle(cle: string): void;
  /**
   * OÙ LA TOILE VIVANTE POSE LA DALLE `id`, en pt de l'appareil (le prototype : `_dalleSurToile` sur un rendu frais, v183b) — la dalle rendue
   * seule par le moteur (`dalleTrame`, à l'échelle 1, sa place déclarée `__dalleInfo.org`), dans la vue du moment. Avec ce rendu (sa forme).
   */
  placeDalle(id: number): { x: number; y: number; w: number; h: number; cv: HTMLCanvasElement } | null;
  /** le canevas de la Toile vivante (le fond de la naissance la recopie à chaque image) */
  toileCanevas(): HTMLCanvasElement | null;
  // ── LE STUDIO (lot 7a ; le prototype : `poseToile`, `anime`, `setW` de lot-STUDIO-PLATEAUX) ──
  /**
   * sème l'aperçu VIVANT du monde `monde` sur `cv`, à la taille `l × h` pt et à la densité de la Toile (`_toileDPR`) : toutes ses cellules
   * colorées (`_shAllColored`, Q132 — sans lui, une douzaine de dalles dans un coin), un semis neuf dans les deux familles (`__fam`). Faux si le
   * moteur ne l'a pas posé.
   */
  apercuSemer(cv: HTMLCanvasElement, monde: string, l: number, h: number): boolean;
  /** une image de l'aperçu vivant (`Toile.apercuImage`) — faux s'il n'est pas semé */
  apercuImage(cv: HTMLCanvasElement): boolean;
  /** l'aperçu s'arrête (`Toile.apercuArret`) : plus rien ne s'y dessine */
  apercuArreter(cv: HTMLCanvasElement): void;
  /** C-369 (R3) — le mouvement en cours de l'aperçu : « n|pose » de son cycle (un mouvement neuf change la marque), null s'il n'est pas semé */
  apercuCycle(cv: HTMLCanvasElement): string | null;
  /** l'aperçu reprend : `bg.__vif = true`, comme le `anime()` du prototype à CHAQUE reprise (sans lui, un aperçu arrêté une fois ne retrouve plus ce que Ramage a préparé) */
  apercuReprendre(cv: HTMLCanvasElement): void;
  /**
   * C-368 (Tom, 11 déc. : « rends-le fluide dès le lancement et ensuite, comme tous les autres designs, comme le code est prévu ») — LE FILM DE LA POUSSE
   * (v90–v91 : la plume de Ramage pousse au Studio, tracée d'avance par les Workers, une image neuve à chaque affichage ; validé alors) est le code du
   * moteur qui rend Ramage fluide au Studio. v127 (C-009) l'avait éteint partout (`_ramFilmOff`) à cause de son disque sur la Toile de l'accueil.
   * Il est rallumé tant que le Studio est ouvert (les réponses des Workers arrivent entre deux images : un rallumage le temps de chaque appel ne les
   * couvrait pas), éteint à sa fermeture : la Toile de l'accueil reste celle de v127.
   */
  apercuFilm(on: boolean): void;
  /** une plume de Ramage pousse dans l'aperçu (`_ramBouge` du moteur) — le relevé de l'iPhone (C-371 : le délai de la première) */
  apercuPousse(): boolean;
  /**
   * CE QUI SE PRÉPARE D'AVANCE, dans le temps qui reste à l'image (le `prepare` du Studio du prototype, v75, v89, v91, v162 — porté tel quel) :
   * l'arrivée de Ramage et de Volubilis (les deux mondes qui ne savent pas la montrer tout de suite), l'événement suivant de Ramage affiché, le
   * semis de l'autre famille. Sans elle, l'aperçu de Ramage reste FIGÉ (Tom, 9 déc. : « il est statique et pas animé »). `tDeb` : l'heure du
   * début de l'image (avant `apercuImage`).
   */
  apercuPreparer(cv: HTMLCanvasElement, tDeb: number): void;
  /**
   * C-371 (Tom, 11 déc. : « ça ne se lance pas encore tout de suite ») — la première plume de Ramage préparée AVANT l'ouverture du Studio, l'accueil au
   * repos : le code de l'aperçu ouvert sur un autre monde — la composition de la famille de Ramage (`apercuCompose` : des graines, AUCUN peintre ne
   * tourne : rien du monde de la Toile n'est peint, ses réglages ne sont pas touchés), puis sa première plume (`apercuPrepare`, le film de la pousse
   * allumé le temps de l'appel ; ses Workers rendent leurs images ensuite). Vrai quand c'est prêt. L'ouverture garde cette composition (`apercuSemer`).
   */
  apercuPreparerRamage(cv: HTMLCanvasElement, l: number, h: number, budget: number): boolean;
  /**
   * C-372 (Tom, 12 déc. : « quand je change de mode puis reviens sur Ramage, ça saute un coup puis c'est fluide ») — on quitte Ramage : son arrivée se
   * préparera de nouveau pendant qu'un autre monde est affiché (le `prepare` du Studio du prototype ne la faisait qu'une fois par composition ; ses
   * plumes l'ont chassée de la réserve du moteur, qui n'en garde que quatre — au retour, le plumage d'avant paraissait, puis le bon d'un coup).
   */
  apercuReprepareRamage(cv: HTMLCanvasElement): void;
  /** v162 (C-175) — un doigt posé sur le Studio : sous Ramage, Mascaret, Chantourné, Guingois, rien ne se prépare (le moteur lit `_apDoigt`) */
  apercuDoigt(pose: boolean): void;
  /** l'aperçu passe au monde `monde`, mêmes graines (`Toile.repaintWorld`) */
  apercuMonde(cv: HTMLCanvasElement, monde: string): void;
  /** les cellules vides de l'aperçu prennent les gris du thème (`Toile.reGrayStudio`) */
  apercuRegriser(cv: HTMLCanvasElement): void;
  /** les palettes du moteur (nom, quatre tons) — dans l'ordre du moteur */
  palettes(): Record<string, { name: string; cols: number[][] }>;
  /** le thème a changé : les cellules vides de la Toile prennent les gris du thème (le prototype : `setTheme` → `Toile.reGray`) */
  regriser(): void;
}

export interface DalleTouchee {
  pid: number | null;
  kind: string;
  nuee?: string;
}

/** v162 (C-175) : les mondes dont l'aperçu ne prépare rien sous le doigt */
const GESTE_APERCU = new Set(['ramage', 'mascaret', 'chantourne', 'guingois']);

export function creerFacade(magasin: Magasin): Facade {
  let paroles: ParoleMoteur[] = [];
  const avenirs = new Map<string, HTMLCanvasElement>();
  let device: HTMLElement | null = null;

  /** la préparation de l'aperçu (le `prepare` du Studio du prototype) : sa phase, son départ ; le doigt posé (v162) */
  let prepPhase: unknown = null;
  let prepDepuis = 0;
  let apercuLeve: number | null = null;
  function toile(): MoteurToile {
    if (!w.Toile) throw new Error("façade : le moteur n'est pas chargé");
    return w.Toile;
  }

  function poserGlobaux(e: Readonly<Etat>): void {
    paroles = e.paroles.map(versMoteur);
    w['promises'] = paroles;
    w['NUE'] = { ...e.cercles };
    w['NUEEMEM'] = { ...e.membres };
    w['NUEDALLE'] = { ...e.dallesCercles };
    w['USER'] = { name: e.utilisateur.prenom ?? 'moi', photo: null, seed: e.utilisateur.graine ?? 0 };
    // la clé privée du moteur : il la lit et l'écrit lui-même (les places des Cercles)
    if (Object.keys(e.placesCercles).length) localStorage.setItem('promi_nueplace', JSON.stringify(e.placesCercles));
    else localStorage.removeItem('promi_nueplace');
    if (e.utilisateur.graine != null) localStorage.setItem('promi_graine', String(e.utilisateur.graine));
  }

  /** le moteur a noté des places (`_placeNote` → `saveState()`) et figé des couleurs (`_dalleFigee`, Q213 ; `NUEDALLE`) : le magasin les
   * garde — sans quoi une parole plantée changeait de couleur au rechargement */
  function rendrePlaces(): void {
    magasin.noterPlaces(
      paroles.map((p) => ({ id: p.id, place: p['place'] as Parole['place'], dalle: p['dalle'] as Parole['dalle'] })),
      { ...((w['NUEDALLE'] as Record<string, NonNullable<Parole['dalle']>> | undefined) ?? {}) },
    );
  }

  function charger(): void {
    if (w.Toile) return;
    w['saveState'] = rendrePlaces;
    w['_grainePropre'] = () => magasin.etat().utilisateur.graine ?? 0;
    // la couleur d'une parole qui n'en a pas encore : tirée de son titre et de sa personne, jamais du hasard ni de son id (Q213, la règle
    // du prototype, app.html ≈ l. 3308 : FNV-1a de « titre|personne », 4 tons) — le moteur l'appelle (`_dalleFigee`)
    w['_dalleDeCle'] = (p: { title?: string | number | null; who?: string | number | null } | null) => {
      const s = `${String(p?.title ?? '')}|${String(p?.who ?? '')}`;
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return { ci: h % 4, lit: 0 };
    };
    const s = document.createElement('script');
    s.text = moteurSource + '\n//# sourceURL=promi-moteur.js';
    document.head.appendChild(s);
    const T = toile();
    T.labelsOn = () => !!magasin.etat().reglages.labels;
    T.labelOf = (g: GraineMoteur): EtiquetteDalle | null => {
      if (!g) return null;
      const e = magasin.etat();
      if (g.kind === 'nuee' && g.nuee) return { who: null, title: e.cercles[g.nuee] ?? g.nuee };
      if (g.pid == null) return null;
      const p = paroles.find((x) => x.id === g.pid);
      if (!p || p.draft) return null;
      const who = typeof p['who'] === 'string' && p['who'] !== 'moi' ? p['who'] : null;
      return { who, title: typeof p['title'] === 'string' ? p['title'] : '' };
    };
  }

  return {
    monter(conteneur) {
      if (!device) {
        device = document.createElement('div');
        device.id = 'device';
        device.className = 'device';
        const stage = document.createElement('div');
        stage.id = 'stage';
        stage.className = 'stage';
        const cv = document.createElement('canvas');
        cv.id = 'toileCv';
        cv.className = 'toilecv';
        stage.appendChild(cv);
        device.appendChild(stage);
        conteneur.appendChild(device);
      }
      const e = magasin.etat();
      this.appliquerTheme(e.reglages.theme);
      poserGlobaux(e);
      charger();
      // le moteur se mesure sur le parent du canevas (`size()`) : il ne le fait qu'au redimensionnement de la fenêtre, ou quand on le lui demande
      w.Toile_resize?.();
    },
    rafraichir() {
      poserGlobaux(magasin.etat());
    },
    planterTout() {
      const e = magasin.etat();
      poserGlobaux(e);
      const T = toile();
      if (T.getPalette() !== e.studio.palette) T.setPalette(e.studio.palette);
      if (T.getHue() !== e.studio.teinte) T.setHue(e.studio.teinte);
      if (T.getTheme() !== e.studio.monde) T.setTheme(e.studio.monde);
      T.sync(paroles.filter((p) => !p.draft).map((p) => p.id));
      rendrePlaces();
    },
    choisirMonde(monde) {
      toile().setTheme(monde);
    },
    choisirPalette(palette, teinte) {
      const T = toile();
      T.setPalette(palette);
      if (teinte) T.setHue(teinte);
    },
    appliquerTheme(theme) {
      device?.classList.toggle('light', theme === 'clair');
      w.Toile?.redraw();
    },
    mondes() {
      return Object.keys(MONDES_ORDRE);
    },
    mondeCourant: () => toile().mondeCourant(),
    couleurDalle(p) {
      const hex = (c: readonly number[]): string =>
        '#' +
        c
          .slice(0, 3)
          .map((v) =>
            Math.max(0, Math.min(255, Math.round(v)))
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
          .toUpperCase();
      const d = p.dalle;
      if (!d) return null;
      if (d.rgb) return hex(d.rgb);
      const m = p.monde ?? toile().mondeCourant();
      const c = toile().tonsDe(m.p, m.h)[d.ci];
      if (!c) return null;
      if (!(d.lit | 0)) return hex(c);
      const r = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(String(toile().colorOf(p.id) ?? ''));
      return r ? hex([+r[1]!, +r[2]!, +r[3]!]) : hex(c);
    },
    tonsStudio() {
      const m = toile().mondeCourant();
      return toile()
        .tonsDe(m.p, m.h)
        .map(
          (c) =>
            '#' +
            c
              .slice(0, 3)
              .map((v) =>
                Math.max(0, Math.min(255, Math.round(v)))
                  .toString(16)
                  .padStart(2, '0'),
              )
              .join('')
              .toUpperCase(),
        );
    },
    rendre(cv, ech, clair, vue, partage) {
      const av = [w['_shLabels'], w['shareHidden']];
      if (partage) {
        w['_shLabels'] = partage.labels;
        w['shareHidden'] = partage.masques;
      }
      try {
        return toile().renderTo(cv, ech, clair, vue ? { vue: true } : undefined);
      } finally {
        if (partage) [w['_shLabels'], w['shareHidden']] = av;
      }
    },
    tailleToile() {
      const c = document.getElementById('toileCv') as HTMLCanvasElement | null;
      return { l: c?.clientWidth || 390, h: c?.clientHeight || 844 };
    },
    lecture() {
      if (!w.Toile_lecture) throw new Error("façade : le moteur n'est pas chargé");
      return w.Toile_lecture();
    },
    redessiner: () => {
      toile().redraw();
    },
    fremir: () => {
      w.Toile_liven?.();
    },
    recadrer: () => {
      w.Toile_recadre?.();
    },
    appareil() {
      if (!device) throw new Error("façade : l'hôte du moteur n'est pas monté");
      return device;
    },
    toucher(x, y) {
      const h = toile().hit(x, y) as { pid?: number | null; kind?: string; nuee?: string } | null;
      if (!h) return null;
      const d: DalleTouchee = { pid: h.pid ?? null, kind: h.kind ?? 'gray' };
      if (h.nuee) d.nuee = h.nuee;
      return d;
    },
    vue() {
      const v = (w.Toile_vueLue as (() => { s: number; ox: number; oy: number }) | undefined)?.();
      return v ? { s: v.s, ox: v.ox, oy: v.oy } : { s: 1, ox: 0, oy: 0 };
    },
    vueALaMain: () => !!w['_vueMain'],
    planterUne(id) {
      const e = magasin.etat();
      poserGlobaux(e);
      const T = toile() as MoteurToile & {
        addPromi(id: number): void;
        addNuee(k: string): void;
        addMember(k: string, id: number): void;
      };
      // plantée dans un Cercle : elle le rejoint (le prototype : `Toile.addNuee`, `addMember`)
      const k = e.paroles.find((p) => p.id === id)?.nuee;
      if (k) {
        T.addNuee(k);
        T.addMember(k, id);
      } else T.addPromi(id);
    },
    planterCercle(cle) {
      poserGlobaux(magasin.etat());
      const T = toile() as MoteurToile & { addNuee(k: string): void };
      T.addNuee(cle);
      T.sync(paroles.filter((p) => !p.draft).map((p) => p.id));
    },
    placeDalle(id) {
      try {
        const T = toile() as MoteurToile & { dalleTrame(cv: HTMLCanvasElement, id: number, k: number): boolean };
        const lc = document.createElement('canvas') as HTMLCanvasElement & { __dalleInfo?: { org?: number[] } };
        if (!T.dalleTrame(lc, id, 1)) return null;
        const o = lc.__dalleInfo?.org;
        if (!o || !o[2] || !device) return null;
        const D = device.getBoundingClientRect();
        const s = D.width / (device.offsetWidth || 390) || 1;
        const tcv = device.querySelector<HTMLCanvasElement>('#toileCv');
        const L = w.Toile_lecture?.();
        if (!tcv || !L) return null;
        const R = tcv.getBoundingClientRect();
        const v = L.vue;
        const sx = R.width / (L.W || tcv.clientWidth || 390);
        return {
          x: (R.left - D.left + (v.ox + v.s * o[0]!) * sx) / s,
          y: (R.top - D.top + (v.oy + v.s * o[1]!) * sx) / s,
          w: ((lc.width / o[2]) * v.s * sx) / s,
          h: ((lc.height / o[2]) * v.s * sx) / s,
          cv: lc,
        };
      } catch {
        return null;
      }
    },
    toileCanevas() {
      return device?.querySelector<HTMLCanvasElement>('#toileCv') ?? null;
    },
    apercuSemer(cv, monde, l, h) {
      const T = toile();
      const dpr = T.vue().dpr || 2;
      cv.width = Math.round(l * dpr);
      cv.height = Math.round(h * dpr);
      const c = cv as HTMLCanvasElement & { __vif?: boolean; __fam?: unknown; __c?: unknown };
      const av = w['_shAllColored'];
      w['_shAllColored'] = true;
      c.__vif = true;
      // C-371 : la composition de Ramage préparée au repos (à cette taille) est gardée ; le reste se compose de nouveau, comme à chaque ouverture
      const pr = (c.__fam as { clair?: { pw?: number; ph?: number } } | null | undefined)?.clair;
      c.__fam = pr?.pw === l && pr.ph === h ? { clair: pr } : null;
      try {
        T.preview(cv, monde, l, h);
      } finally {
        w['_shAllColored'] = av;
      }
      return !!c.__c;
    },
    apercuImage(cv) {
      if (!(cv as HTMLCanvasElement & { __c?: unknown }).__c) return false;
      return toile().apercuImage(cv);
    },
    apercuCycle(cv) {
      const cy = (cv as HTMLCanvasElement & { __c?: { cy?: { n?: number; pose?: number } } }).__c?.cy;
      return cy ? `${String(cy.n ?? 0)}|${String(cy.pose ?? 0)}` : null;
    },
    apercuReprendre(cv) {
      (cv as HTMLCanvasElement & { __vif?: boolean }).__vif = true;
    },
    apercuFilm(on) {
      w['_ramFilmOff'] = !on;
    },
    apercuPousse() {
      return !!w['_ramBouge'];
    },
    apercuArreter(cv) {
      (cv as HTMLCanvasElement & { __vif?: boolean }).__vif = false;
      toile().apercuArret(cv);
    },
    apercuPreparer(cv, tDeb) {
      const T = toile();
      const bg = cv as HTMLCanvasElement & {
        __c?: { th: string; cy?: { prem?: boolean; n?: number } };
        __fam?: { clair?: unknown } | null;
      };
      const c = bg.__c;
      if (!c) return;
      if (w['_apDoigt'] && GESTE_APERCU.has(c.th)) return;
      const clair = (w['_apercuClair'] ?? {}) as Record<string, unknown>;
      const ecoule = (): number => performance.now() - tDeb;
      // v89 : Ramage affiché et immobile — il prépare l'événement tiré d'avance (v91 : aussi pendant la pousse)
      if (c.th === 'ramage') {
        const cy0 = c.cy;
        const lim = w['_ramBouge'] ? 12 : cy0?.prem && cy0.n === 1 ? 34 : 30;
        const r2 = lim - ecoule();
        if (r2 > 2) T.apercuPrepareProchain(bg, Math.min(lim - 2, r2));
        return;
      }
      // v91 : Ramage prépare son premier événement dès l'ouverture du Studio, quel que soit le monde affiché (tranches de 5 ms)
      const r3 = 10 - ecoule();
      if (r3 > 2) {
        if (!clair[c.th] && !bg.__fam?.clair) T.apercuCompose(bg, 'ramage');
        else T.apercuPrepare(bg, 'ramage', Math.min(5, r3));
      }
      const ph = w['_apPhase'];
      if (ph !== prepPhase) {
        prepPhase = ph;
        prepDepuis = performance.now();
      }
      if (performance.now() - prepDepuis < 4000) return;
      if (!clair[c.th] && !bg.__fam?.clair) {
        if (ecoule() < 8) T.apercuCompose(bg, 'ramage');
        return;
      }
      for (const m of ['ramage', 'volubilis']) {
        if (m === c.th) continue;
        const reste = 10 - ecoule();
        if (reste < 2) return;
        if (!T.apercuPrepare(bg, m, Math.min(6, reste))) return;
      }
    },
    apercuPreparerRamage(cv, l, h, budget) {
      const T = toile();
      const bg = cv as HTMLCanvasElement & {
        __c?: unknown;
        __vif?: boolean;
        __fam?: { clair?: { pw?: number; ph?: number } } | null;
      };
      const pr = bg.__fam?.clair;
      if (!(pr?.pw === l && pr.ph === h)) {
        // le Studio est fermé : son aperçu d'avant ne sert plus (l'ouverture sème de nouveau) ; la famille de Ramage se compose à la taille du Studio
        const dpr = T.vue().dpr || 2;
        cv.width = Math.round(l * dpr);
        cv.height = Math.round(h * dpr);
        bg.__fam = {};
        bg.__vif = true;
        bg.__c = { pw: l, ph: h };
        try {
          T.apercuCompose(bg, 'ramage');
        } finally {
          delete bg.__c;
        }
        return false;
      }
      const av = w['_ramFilmOff'];
      w['_ramFilmOff'] = false;
      try {
        return T.apercuPrepare(bg, 'ramage', budget);
      } finally {
        w['_ramFilmOff'] = av;
      }
    },
    apercuReprepareRamage(cv) {
      const bg = cv as HTMLCanvasElement & {
        __c?: { prep?: Record<string, boolean> };
        __fam?: Record<string, { prep?: Record<string, boolean> } | null> | null;
      };
      // le moteur relit `c.prep` à chaque préparation (`c.prep = c.prep || {}`) : on le remplace, sans les clés de Ramage
      for (const c of [bg.__c, ...Object.values(bg.__fam ?? {})])
        if (c?.prep) c.prep = Object.fromEntries(Object.entries(c.prep).filter(([k]) => !k.startsWith('ramage|')));
    },
    apercuDoigt(pose) {
      if (apercuLeve != null) horloge().annuleMinuteur(apercuLeve);
      apercuLeve = null;
      if (pose) w['_apDoigt'] = true;
      // tout reprend 400 ms après le lever (v162)
      else
        apercuLeve = horloge().minuteur(() => {
          w['_apDoigt'] = false;
          apercuLeve = null;
        }, 400);
    },
    apercuMonde(cv, monde) {
      toile().repaintWorld(cv, monde);
    },
    apercuRegriser(cv) {
      toile().reGrayStudio(cv);
    },
    palettes: () => toile().palettes(),
    regriser() {
      toile().reGray();
    },
    dalleAvenir(id, tw, th, a) {
      const T = toile() as MoteurToile & {
        dalleAvenir(cv: HTMLCanvasElement, k: number, o: Record<string, unknown>): boolean;
      };
      try {
        const L = w.Toile_lecture?.();
        const sig = L
          ? `${String(L.graines.length)}:${L.graines.map((q) => (q.pid == null ? '' : String(q.pid))).join(';')}`
          : '';
        const neuf = !!T.semisNeuf();
        const A = { id, chiche: a.chiche, title: neuf ? a.title : '', who: neuf ? a.who || 'moi' : 'moi' };
        const cle = [
          id,
          Math.round(tw),
          Math.round(th),
          A.chiche ? 1 : 0,
          A.title,
          A.who,
          JSON.stringify(T.mondeCourant()),
          sig,
        ].join('|');
        const deja = avenirs.get(cle);
        if (deja) return deja;
        const c1 = document.createElement('canvas');
        if (!enSombre(() => T.dalleAvenir(c1, 1, A)) || !c1.width) return null;
        const k = Math.min(tw / c1.width, th / c1.height);
        const c2 = document.createElement('canvas');
        if (!enSombre(() => T.dalleAvenir(c2, k, A)) || !c2.width) return null;
        if (avenirs.size > 8) avenirs.delete(avenirs.keys().next().value!);
        avenirs.set(cle, c2);
        return c2;
      } catch {
        return null;
      }
    },
    poserDalle(g, id, x, y, l, h, o, themeAppareil) {
      const f = w['_poseDalle'] as
        ((...a: unknown[]) => { x: number; y: number; w: number; h: number } | null) | undefined;
      const r = f ? (themeAppareil ? f(g, id, x, y, l, h, o) : enSombre(() => f(g, id, x, y, l, h, o))) : null;
      return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
    },
    rendreDalle(id, tw, th, o) {
      const f = w['_rendDalle'] as
        ((...a: unknown[]) => (HTMLCanvasElement & { __dalleInfo?: { lum?: number } }) | null) | undefined;
      const cv = f ? (o ? f(id, tw, th, o) : f(id, tw, th)) : null;
      if (!cv || !cv.width) return null;
      const L = cv.__dalleInfo?.lum;
      return { cv, lum: typeof L === 'number' ? L : null };
    },
    clarteDalle(id, tw, th, o, themeAppareil) {
      const f = w['_rendDalle'] as
        ((...a: unknown[]) => (HTMLCanvasElement & { __dalleInfo?: { lum?: number } }) | null) | undefined;
      const cv = f ? (themeAppareil ? f(id, tw, th, o) : enSombre(() => f(id, tw, th, o))) : null;
      const L = cv?.__dalleInfo?.lum;
      return typeof L === 'number' ? L : null;
    },
    labDalle(id, monde) {
      try {
        const T = toile() as MoteurToile & {
          dalleTrame(cv: HTMLCanvasElement, id: number, k: number, m: MondeDalle, o: { donnees: boolean }): boolean;
        };
        const cv = document.createElement('canvas') as HTMLCanvasElement & { __dalleInfo?: { lab?: number[] } };
        if (!enSombre(() => T.dalleTrame(cv, id, 1, monde, { donnees: true }))) return null;
        const L = cv.__dalleInfo?.lab;
        return L && L.length >= 3 ? [L[0]!, L[1]!, L[2]!] : null;
      } catch {
        return null;
      }
    },
    dalleIle(id, monde, o) {
      try {
        const T = toile() as MoteurToile & {
          dalleTrame(cv: HTMLCanvasElement, id: number, k: number, m: MondeDalle | undefined, o: object): boolean;
        };
        const cv = document.createElement('canvas') as HTMLCanvasElement & {
          __dalleInfo?: { lab?: number[]; plein?: number };
          __aura?: number;
        };
        // l'Aura garde le monde de plantation (v34) : le canevas le DÉCLARE avant d'être peint (le juge de la découpe, famille H, l'exempte nommément)
        cv.__aura = 1;
        if (!T.dalleTrame(cv, id, 1, monde, { ...(o ?? {}), donnees: true }) || !cv.width) return null;
        return cv;
      } catch {
        return null;
      }
    },
    tonsPelote() {
      return ((toile().cols() as number[][] | null) ?? []).map((c) => [c[0]!, c[1]!, c[2]!]);
    },
    paletteCourante: () => toile().getPalette(),
    couvrirToile(couverte) {
      const st = document.getElementById('stage');
      if (!st || (st.style.display === 'none') === couverte) return;
      st.style.display = couverte ? 'none' : '';
      if (!couverte) toile().redraw();
    },
    dalleEntiere(id) {
      const T = toile();
      const a = T.dalleAbs(id) as { minx: number; miny: number; w: number; h: number } | null;
      const t = (T.taille as (() => { w: number; h: number }) | undefined)?.() ?? { w: 1e9, h: 1e9 };
      return !!a && a.minx > 1 && a.miny > 1 && a.minx + a.w < t.w - 1 && a.miny + a.h < t.h - 1;
    },
    poserUn(g, cv, cx, cy) {
      (w['_poseUn'] as (g: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y: number) => void)(
        g,
        cv,
        cx,
        cy,
      );
    },
  };
}

/**
 * L'ordre des vingt mondes au Studio (le `order` du prototype) et ceux de Ma Parole ! (`_mondesCercle`), relevés le 20 nov. 2026.
 * vrai = un monde de Ma Parole ! (payant). Le Studio (lot 7) les lira d'ici ; leurs prix : src/metier/achats.ts.
 */
export const MONDES_ORDRE: Readonly<Record<string, boolean>> = {
  encre: false,
  touffe: false,
  brouillamini: false,
  halin: false,
  esquille: false,
  mosaique: false,
  braille: false,
  pixel: false,
  ramage: true,
  guingois: true,
  chantourne: true,
  volubilis: true,
  madrure: true,
  chamade: true,
  ritournelle: true,
  bobinette: true,
  mascaret: true,
  terrazzo: true,
  gravure: true,
  sillons: true,
};
