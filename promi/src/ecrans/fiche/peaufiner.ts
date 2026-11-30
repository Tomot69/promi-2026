/**
 * PEAUFINER SUR LA FICHE (lot 3b-1 ; le prototype : `bati()` et `ouvre()` de lot-S2, la rangée LE TRAIT de lot-PINCEAU, C-134, C-192, C-197).
 *
 * La barre « Peaufiner » de la fiche ouvre la page de réglages de la parole : elle couvre la fiche jusqu'à la barre (0 → 760, le corps de sa
 * nature : le cobalt d'un Promi, le framboise d'un Chiche, les deux thèmes — C-132), la barre reste à sa place et son ▾ se retourne. Les
 * rangées, dans l'ordre de l'inventaire : la tête (le titre de la parole, le X), LE TRAIT (son aperçu, son nom), À QUI (un Promi qui n'est pas
 * à soi) ou QUI OSE ? (un Chiche que j'ai lancé), AVEC (un Chiche ; vide, en pointillés), AVANT, DANS UN CERCLE (un Promi), la NOTE, les
 * PIÈCES JOINTES, les murs de Ma Parole !, SUPPRIMER CE PROMI / CE CHICHE. Les briques sont celles de la page + (src/ecrans/peaufiner).
 *
 * Il paraît et part en flaques (C-271 ; le prototype le posait d'un coup), comme celui de la page + ; le X et un glissement vers le bas le
 * referment — la fiche reste (C-134, C-193) ; un choix s'écrit tout de suite (le magasin, `peaufiner`) et la valeur de sa rangée se détrace
 * puis se trace (C-279).
 */
import type { Magasin } from '../../etat/magasin.ts';
import type { Parole } from '../../donnees/schema.ts';
import { masqueFlaques, type ControlePassage } from '../../animation/flaques/passage.ts';
import { creerPeauf } from '../peaufiner/briques.ts';
import { PINCEAUX } from '../page-plus/pinceaux.ts';
import { el, largeurRendue, surToucher } from '../commun.ts';
import { horloge } from '../../animation/horloge.ts';
import { tiroir } from '../../animation/tiroir.ts';
import { doux, PLIE, plier, reduit, vueDe } from '../../animation/plie.ts';
import { relever } from '../../animation/releve.ts';
import { changerRangee } from './membres.ts';
import { palette } from '../../design/jetons.ts';
import { connus as connusDe, monterAjout, rendreListe } from '../personnes/gens.ts';
import { motAvant, dateQuand } from '../../metier/echeance.ts';
import { recue } from '../../metier/fiche.ts';
import { TEXTES_PAGE_PLUS as TP } from '../../textes/page-plus.ts';
import { champSansEmoji } from '../../metier/emoji.ts';
import { champExemple } from '../../animation/trace/retour.ts';
import { changerTexte } from '../../animation/trace/trace.ts';
import { prenomsSurLaLigne } from '../../metier/cercle.ts';
import { estMoi, noyauxMembres, peindreNoyaux, rangeeNoyaux } from './noyaux.ts';
import { batirTete } from './cercle.ts';

const TXT = {
  trait: 'LE TRAIT',
  aQui: 'À QUI',
  quiOse: 'QUI OSE ?',
  avec: 'AVEC',
  personne: 'personne',
  moi: 'moi',
  moiTete: 'Moi',
  enLair: 'en l’air',
  supprimerPromi: 'SUPPRIMER CE PROMI',
  supprimerChiche: 'SUPPRIMER CE CHICHE',
  // le Peaufiner d'un Cercle (lot 5 ; `PLAN` de lot-NUEE-PEAUFINER)
  description: 'DESCRIPTION',
  descriptionVide: 'présente le Cercle, son but…',
  descriptionVis: 'visible par tous les membres',
  membres: 'MEMBRES',
  // Tom fait toujours partie de son Cercle (27 nov. 2026) : seul, MEMBRES le dit
  personneEncore: 'Toi, pour l’instant',
  aucunFichier: 'aucun fichier',
  fichiersVis: 'visibles par le Cercle',
  dissoudre: 'DISSOUDRE LE CERCLE',
  visible: (qui: string): string => `visible par ${qui}`,
  visibles: (qui: string): string => `visibles par ${qui}`,
} as const;

/** C-134 (v146) : un glissement de 220 pt vers le bas referme Peaufiner, un de 60 pt non — le seuil est entre les deux */
const SEUIL_GLISSE = 120;

export interface PeaufinerFiche {
  ouvrir(): void;
  fermer(anime?: boolean): void;
  ouvert(): boolean;
  /** la parole a changé (le magasin) : la page se rebâtit si elle est ouverte (jamais calendrier ouvert) */
  reposer(): void;
  /**
   * le « + » des membres (C-254 ; le prototype : `ouvreGens` de lot-V181A-CERCLE) : Peaufiner s'ouvre sur les personnes de la parole, leur rangée
   * dépliée, et le panneau glisse jusqu'à elles (420 ms) ; sur un Promi à soi, la rangée À QUI paraît pour l'occasion (`_v184Qui`)
   */
  ouvrirPersonnes(): void;
  /** la fiche se ferme, ou s'ouvre sur autre chose : MEMBRES est replié à la prochaine ouverture (C-342) */
  oublier(): void;
}

export function monterPeaufinerFiche(o: {
  fi: HTMLElement;
  barre: HTMLElement;
  chevron: HTMLElement;
  magasin: Magasin;
  parole: () => Parole | null;
  /** Peaufiner est parti (ses flaques finies) */
  parti?: () => void;
  /** LA COULEUR : celle de la dalle de la parole, telle que la Toile la peint (null : « au hasard ») */
  couleur: (p: Parole) => string | null;
  /** SUPPRIMER (la confirmation, la pierre tombale : lot 3b-1b) — tant qu'il n'est pas branché, sa rangée se déclare inactive */
  supprimer?: (p: Parole) => void;
  /** lot 5 : le Cercle ouvert (sa clé) — Peaufiner porte alors ses réglages à lui */
  cercle?: () => string | null;
  /** « Planter dans le Cercle » touché dans Peaufiner : son menu (C-230) */
  planter?: (bouton: HTMLElement) => void;
  /** DISSOUDRE LE CERCLE (C-192) : la feuille de confirmation, puis l'annulation */
  dissoudre?: (cle: string) => void;
  /** LA COULEUR d'un Cercle (le mur) : celle de sa dalle (`NUEDALLE`), ou rien */
  couleurCercle?: (cle: string) => string | null;
  /** un prénom sous son disque : entier s'il tient, sinon six lettres et « . » (la règle de la fiche) */
  court: (nom: string) => string;
}): PeaufinerFiche {
  const { fi, barre, chevron, magasin } = o;
  const L = TP.peauf;
  const corps = el('div', { id: 'dpdCorps', class: 'dpd-corps', role: 'region', 'aria-label': 'Peaufiner' });
  corps.hidden = true;
  fi.appendChild(corps);
  const pf = creerPeauf(corps);
  let ouvert = false;

  // ── LES PERSONNES (le prototype : `_gensFiche`) — « à qui » (la tête « Moi », choisie tant que personne d'autre, avec sa croix ; la toucher
  //    retire tout le monde) et « avec » (sans tête) ; une personne touchée s'ajoute, sa croix la retire. Écrit tout de suite ; Peaufiner se
  //    rebâtit, la rangée reste ouverte. ──
  type Cle = 'who' | 'avec';
  let gensOuvert: Cle | null = null;
  /** Peaufiner ouvert par le « + » des membres : la rangée À QUI est là, même sur un Promi à soi (le prototype : `_v184Qui`) */
  let parLePlus = false;
  const lire = (p: Parole, k: Cle): string[] =>
    (k === 'avec' ? (typeof p.suite?.['avec'] === 'string' ? p.suite['avec'] : '') : (p.who ?? ''))
      .replace(/\s+et\s+moi\s*$/i, '')
      .split(/\s*[,·]\s*/)
      .map((n) => n.trim())
      .filter((n) => n && !/^(moi|le groupe|qui \?|personne)$/i.test(n));
  const ecrire = (p: Parole, k: Cle, l: string[]): void => {
    magasin.peaufiner(p.id, k === 'avec' ? { avec: l } : { qui: l }, Date.now());
  };
  const connus = (): string[] => connusDe(magasin.etat());
  let defile0 = 0;
  const ajout = monterAjout({
    parent: fi,
    // (sur un Cercle, la carte MEMBRES dépliée : `#npMemb.np-ouv`)
    zone: () => corps.querySelector<HTMLElement>('.s2-reg.s2-ouv .ph-add, #npMemb.np-ouv .ph-add'),
    surface: fi,
    connus,
    valider: (n) => {
      const k = o.cercle?.();
      if (k && gensCercle) {
        const l = magasin.etat().membres[k] ?? [];
        if (!l.includes(n)) magasin.membresCercle(k, [...l, n]);
        return;
      }
      const p = o.parole();
      if (!p || !gensOuvert) return;
      const l = lire(p, gensOuvert);
      if (!l.includes(n)) ecrire(p, gensOuvert, [...l, n]);
    },
    // rien ne passe sous le clavier : la liste de Peaufiner défile (le prototype : `saSuis`, le conteneur qui défile)
    deplacer: (y) => {
      if (y < 0.01) {
        defile0 = corps.scrollTop;
        return;
      }
      corps.scrollTop = defile0 + y;
    },
  });
  function gens(p: Parole, k: Cle): HTMLElement {
    gensOuvert = k;
    const { gn, zone } = rendreListe(
      {
        nat: p.chiche ? 'chiche' : 'promi',
        choisis: () => lire(p, k),
        tete: k === 'who' ? TXT.moiTete : null,
        teteOn: () => !lire(p, k).length,
        teteCroix: true,
        connus,
        touche: (nom, croix) => {
          const l = lire(p, k);
          if (nom === null) ecrire(p, k, []);
          else if (croix)
            ecrire(
              p,
              k,
              l.filter((x) => x !== nom),
            );
          else if (!l.includes(nom)) ecrire(p, k, [...l, nom]);
        },
      },
      ajout.touche,
    );
    ajout.rendre(zone);
    horloge().image(() => {
      ajout.poser();
    });
    return gn;
  }
  /** C-342 : le Cercle dont MEMBRES est déplié — tant que sa fiche est ouverte, Peaufiner fermé puis rouvert compris */
  let membresOuverts: string | null = null;
  /** la ligne de MEMBRES (son libellé, ses prénoms), en pt depuis le haut de la carte : au-dessus des pastilles */
  const LIGNE_MEMBRES = 54;
  /** l'instant du dernier défilement (C-342) */
  let defileA = -1e9;
  corps.addEventListener('scroll', (ev) => {
    defileA = ev.timeStamp;
  });
  /** les MEMBRES d'un Cercle, dépliés (le choix des personnes, sans tête : « Toi » n'est pas un membre qu'on retire) */
  let gensCercle = false;
  function gensDuCercle(k: string): HTMLElement {
    gensCercle = true;
    const membres = (): string[] => (magasin.etat().membres[k] ?? []).filter((n) => !/^moi$/i.test(n));
    const { gn, zone } = rendreListe(
      {
        nat: 'nuee',
        choisis: membres,
        tete: null,
        teteOn: () => false,
        teteCroix: false,
        connus,
        touche: (nom, croix) => {
          if (nom === null) return;
          const l = membres();
          if (croix)
            magasin.membresCercle(
              k,
              l.filter((x) => x !== nom),
            );
          else if (!l.includes(nom)) magasin.membresCercle(k, [...l, nom]);
        },
      },
      ajout.touche,
    );
    ajout.rendre(zone);
    horloge().image(() => {
      ajout.poser();
    });
    return gn;
  }

  /**
   * LE PEAUFINER D'UN CERCLE (lot 5 ; `PLAN` de lot-NUEE-PEAUFINER, lot-NUEE-CERCLE, C-192) — en cotes absolues sur deux pages de 760 : la tête
   * (le nom, le X), LE TRAIT (son rail toujours déplié, 110 → 228), DESCRIPTION (244), MEMBRES (364), PIÈCES JOINTES (444), « Planter dans le
   * Cercle » (552), le bloc de Ma Parole ! (630, 384 de haut), DISSOUDRE LE CERCLE (104 sous le bloc). MEMBRES déplié grandit de la liste des
   * personnes : ce qui le suit descend d'autant (C-242).
   */
  function batirCercle(k: string): void {
    const e = magasin.etat();
    // MEMBRES déplié qu'un membre de plus ou de moins rebâtit : ses disques changent sous les yeux, sa hauteur glisse de celle qu'on voit
    const cmAvant = corps.querySelector<HTMLElement>('#npMemb.np-ouv');
    const vueAvant = cmAvant ? vueDe(cmAvant, []) : null;
    poserDisques(k, !!cmAvant);
    const info = e.infosCercles[k] ?? {};
    const liste = el('div', { class: 's2-liste np-liste' });
    const tete = pf.tete(e.cercles[k] ?? k, TP.fermerGlyphe, TP.fermer, () => {
      fermer();
    });
    tete.classList.add('np-tete');
    liste.appendChild(tete);
    const carte = (id: string, y: number, h: number, lab: string, val: string | null): HTMLElement => {
      const c = el('div', { id, class: 'np-carte' });
      c.style.top = `${String(y)}px`;
      c.style.minHeight = `${String(h)}px`;
      const l = el('div', { class: 'np-lab' });
      l.textContent = lab;
      c.appendChild(l);
      if (val != null) {
        const v = el('div', { class: 'np-val' });
        v.textContent = val;
        c.appendChild(v);
      }
      return c;
    };
    // LE TRAIT : son rail toujours déplié ; un toucher choisit (le trait de la fiche se refait sous les yeux)
    const nomT = typeof info.trait === 'string' && PINCEAUX.some((x) => x.nom === info.trait) ? info.trait : 'Plein';
    const ct = carte('npTrait', 110, 118, TXT.trait, nomT);
    ct.appendChild(
      railPinceaux(
        ct,
        nomT,
        (n) => {
          magasin.peaufinerCercle(k, { trait: n });
        },
        ct.querySelector<HTMLElement>('.np-lab'),
      ),
    );
    liste.appendChild(ct);
    // DESCRIPTION : le champ (sans emoji), sa ligne de visibilité
    const cd = carte('npDesc', 244, 104, TXT.description, null);
    const ta = el('textarea', { id: 'nqNote', class: 'np-champ', rows: '1' });
    ta.value = info.note ?? '';
    // lot 4b (C-271) : « présente le Cercle, son but… » part et revient en se traçant (la brique commune)
    champExemple(ta, TXT.descriptionVide);
    champSansEmoji(ta);
    // écrite en quittant le champ (`blur` : un champ que le filtre des emoji a réécrit ne produit plus de `change`) ; le magasin compare avant d'écrire
    for (const t of ['change', 'blur'] as const)
      ta.addEventListener(t, () => {
        // une note vide jamais écrite n'est pas une note : sans ce garde, quitter le champ vide écrivait `note: ''`, Peaufiner se rebâtissait
        // sous le doigt et le texte d'exemple revenait d'un coup, sans son tracé (lot 4b)
        if ((magasin.etat().infosCercles[k]?.note ?? '') === ta.value) return;
        magasin.peaufinerCercle(k, { note: ta.value });
      });
    const bd = el('div', { class: 'np-bas' });
    bd.textContent = TXT.descriptionVis;
    cd.append(ta, bd);
    liste.appendChild(cd);
    // MEMBRES : « Rachel · Marion » — autant de prénoms que la ligne en contient (C-341, posés une fois la carte dans la page) ; déplié : le choix
    // des personnes
    const cm = carte('npMemb', 364, 64, TXT.membres, '');
    // le signe de ce qui se plie (celui de la barre Peaufiner) : ▾, retourné une fois déplié
    const signe = el('i', { class: 'np-signe', 'aria-hidden': 'true' });
    signe.textContent = chevron.textContent;
    cm.appendChild(signe);
    liste.appendChild(cm);
    // PIÈCES JOINTES : celles du Cercle et de ses paroles ; le sélecteur de fichiers s'ouvre dans le geste
    const n =
      (info.fichiers?.length ?? 0) +
      e.paroles
        .filter((q) => q.nuee === k && !q.draft)
        .reduce((s2, q) => s2 + (Array.isArray(q.suite?.['files']) ? (q.suite['files'] as unknown[]).length : 0), 0);
    const cf = carte('npFich', 444, 92, L.pieces, n ? L.piecesVal(n) : TXT.aucunFichier);
    const fin = el('input', { type: 'file', multiple: '', class: 's2-fichiers', 'aria-hidden': 'true' });
    fin.addEventListener('change', () => {
      const avant = info.fichiers ?? [];
      const noms = [...(fin.files ?? [])].map((f) => f.name).filter((x) => !avant.includes(x));
      if (noms.length) magasin.peaufinerCercle(k, { fichiers: [...avant, ...noms] });
    });
    cf.addEventListener('click', () => {
      fin.click();
    });
    const bf = el('div', { class: 'np-bas' });
    bf.textContent = TXT.fichiersVis;
    cf.append(fin, bf);
    liste.appendChild(cf);
    // « Planter dans le Cercle » : le même bouton que la fiche, son menu (C-230)
    const pl = batirTete().planter;
    pl.removeAttribute('id');
    pl.classList.add('np-planter');
    surToucher(pl, () => {
      o.planter?.(pl);
    });
    liste.appendChild(pl);
    // le bloc de Ma Parole ! (des murs, flous)
    const mu = pf.murs(L.murs, o.couleurCercle?.(k) ?? null);
    mu.classList.add('np-murs');
    liste.appendChild(mu);
    // DISSOUDRE LE CERCLE
    const di = el('div', { id: 'npDiss', class: 'np-carte np-diss', role: 'button' });
    const dl = el('div', { class: 'np-lab' });
    dl.textContent = TXT.dissoudre;
    di.appendChild(dl);
    surToucher(di, () => {
      o.dissoudre?.(k);
    });
    liste.appendChild(di);
    liste.appendChild(el('div', { id: 'npPied' }));
    // MEMBRES déplié : la liste des personnes sous sa rangée (elle le reste quand Peaufiner se rebâtit), ce qui suit descend d'autant
    const ouvreM = (): void => {
      const ctl = el('div', { class: 's2-ctl np-ctl' });
      // les disques des membres, leur prénom dessous (C-349), puis le choix des personnes (ajouter, retirer)
      ctl.append(disquesM, gensDuCercle(k));
      cm.appendChild(ctl);
      cm.classList.add('np-ouv');
    };
    const plierM = (ouvre: boolean): void => {
      const ctl = cm.querySelector<HTMLElement>('.s2-ctl');
      if (ouvre) gensCercle = true;
      plier(
        cm,
        ouvre,
        (o) => {
          if (o && !cm.querySelector('.s2-ctl')) ouvreM();
          cm.classList.toggle('np-ouv', o);
          if (ctl) ctl.hidden = !o;
        },
        {
          parties: [...cm.querySelectorAll<HTMLElement>('.np-lab, .np-val, .np-signe')],
          suite: descendre,
          fin: () => {
            if (!ouvre) ctl?.remove();
          },
        },
      );
      relever(`MEMBRES : ${ouvre ? 'déplié' : 'replié'}`, PLIE.duree + 100);
      retourner(signe, () => signe.classList.toggle('np-retourne', ouvre));
    };
    if (pf.ouverte === TXT.membres) {
      ouvreM();
      signe.classList.add('np-retourne');
    }
    // C-342 (Tom, 30 nov. 2026 : « si je retouche quelque part ça remet en texte ») : dépliée, elle le reste — seule LA LIGNE elle-même (son libellé,
    // ses prénoms) la replie, ou la fermeture de la fiche. Écart voulu au prototype : toute la carte la repliait (les marges, l'air entre les
    // pastilles). Un doigt qui arrête l'élan du défilement n'est pas un toucher.
    let elanArrete = false;
    cm.addEventListener('pointerdown', (ev) => {
      elanArrete = ev.timeStamp - defileA < 120;
    });
    surToucher(cm, (ev) => {
      if (elanArrete) return;
      if (pf.ouverte !== TXT.membres) {
        pf.ouverte = TXT.membres;
        membresOuverts = k;
        plierM(true);
        return;
      }
      const R = cm.getBoundingClientRect();
      if ((ev.clientY - R.top) / (R.width / cm.offsetWidth || 1) > LIGNE_MEMBRES) return;
      pf.ouverte = null;
      membresOuverts = null;
      gensCercle = false;
      ajout.remettre();
      plierM(false);
    });
    const avant = corps.querySelector('#npMemb .np-val')?.textContent ?? '';
    pf.poser(liste);
    const vm = valeurMembres(cm, e.membres[k] ?? []);
    const val = cm.querySelector<HTMLElement>('.np-val')!;
    if (avant) changerTexte(val, avant, vm);
    else val.textContent = vm;
    if (vueAvant && cm.classList.contains('np-ouv') && Math.abs(vueAvant.h - cm.offsetHeight) > 0.5)
      plier(cm, true, () => undefined, { suite: descendre, de: vueAvant });
    descendre();
  }
  /** les disques des membres (le composant des Noyaux d'une fiche), les mêmes nœuds quand Peaufiner se rebâtit */
  const disquesM = el('div', { class: 'np-disques' });
  function poserDisques(k: string, vus: boolean): void {
    const e = magasin.etat();
    const N = noyauxMembres(e.membres[k] ?? [], e.paroles);
    const cle = JSON.stringify([k, N]);
    if (disquesM.dataset['cle'] === cle) return;
    const anime = vus && !!disquesM.dataset['cle']?.startsWith(`["${k}"`);
    disquesM.dataset['cle'] = cle;
    changerRangee(
      disquesM,
      () => {
        disquesM.innerHTML = rangeeNoyaux(N, palette.mauve77, false, o.court);
        peindreNoyaux(disquesM);
      },
      anime && !reduit(),
    );
  }
  /** C-341 : les prénoms qui tiennent entre le libellé et le bord de la carte (12 pt d'air au moins) */
  function valeurMembres(cm: HTMLElement, membres: readonly string[]): string {
    const val = cm.querySelector<HTMLElement>('.np-val')!;
    const lab = cm.querySelector<HTMLElement>('.np-lab')!;
    const s = getComputedStyle(cm);
    const place =
      cm.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - lab.offsetWidth - 12 - largeurSigne(cm);
    // (la mesure se fait sur la valeur posée : un bloc vide n'a pas de largeur)
    val.textContent = TXT.personneEncore;
    return membres.some((n) => !estMoi(n))
      ? prenomsSurLaLigne(membres, ' · ', '', (t) => largeurRendue(val, t) <= place)
      : TXT.personneEncore;
  }
  /** le signe et son air */
  const largeurSigne = (cm: HTMLElement): number => {
    const s = cm.querySelector<HTMLElement>('.np-signe')!;
    return s.offsetWidth + parseFloat(getComputedStyle(s).marginLeft);
  };
  /** ce qui suit MEMBRES descend de ce qu'il a grandi (C-242 : `_npGensH`) */
  function descendre(): void {
    const cm = corps.querySelector<HTMLElement>('#npMemb');
    if (!cm) return;
    const dh = Math.max(0, cm.offsetHeight - 64);
    for (const [sel, y] of [
      ['#npFich', 444],
      ['.np-planter', 552],
      ['.np-murs', 630],
      ['#npDiss', 1118],
    ] as const) {
      const x = corps.querySelector<HTMLElement>(sel);
      if (x) x.style.top = `${String(y + dh)}px`;
    }
    const pied = corps.querySelector<HTMLElement>('#npPied');
    if (pied) pied.style.height = `${String(Math.max(1520, 1118 + dh + 64 + 56))}px`;
  }

  // C-347 : il monte du bas et y redescend (le tiroir, le même que sur la page +)
  const T = tiroir(corps, 'Peaufiner');

  const passages = new Map<HTMLElement, ControlePassage>();

  function enFlaques(e: HTMLElement, sens: 'paraît' | 'part', fin?: () => void): void {
    passages.get(e)?.stop?.();
    passages.delete(e);
    const c = masqueFlaques(e, {
      mode: sens === 'paraît' ? 'ouvre' : 'couvre',
      duree: 300,
      fin: (c) => {
        passages.delete(e);
        if (!c.arrete) fin?.();
      },
    });
    if (!c.arrete) passages.set(e, c);
  }
  /** le ▾ se retourne : il part en flaques, puis revient retourné, en flaques (C-271) */
  function retourne(ouvre: boolean): void {
    retourner(chevron, () => fi.classList.toggle('dpd-ouv', ouvre));
  }
  function retourner(e: HTMLElement, pose: () => void): void {
    if (reduit()) {
      pose();
      return;
    }
    enFlaques(e, 'part', () => {
      queueMicrotask(() => {
        pose();
        enFlaques(e, 'paraît');
      });
    });
  }

  /** à qui la note et les pièces sont visibles (`destinataire` de lot-S2) : qui me l'a promise, à qui je la promets, ou son Cercle */
  function destinataire(p: Parole): string | null {
    if (p.from && p.from !== 'moi') return p.from;
    if (p.who && p.who !== 'moi' && p.who !== 'le groupe') return p.who;
    if (p.nuee && p.nuee !== 'soi') return magasin.etat().cercles[p.nuee] ?? p.nuee;
    return null;
  }

  function batir(p: Parole): void {
    const s = p.suite ?? {};
    const chiche = !!p.chiche;
    const liste = el('div', { class: 's2-liste' });
    liste.appendChild(
      pf.tete(p.title, TP.fermerGlyphe, TP.fermer, () => {
        fermer();
      }),
    );
    // LE TRAIT : son aperçu (96 pt, à la teinte des libellés), son nom (le prototype : `#dpTraitReg`, lot-PINCEAU)
    const nom = typeof s['trait'] === 'string' && PINCEAUX.some((x) => x.nom === s['trait']) ? s['trait'] : 'Plein';
    const rt = pf.rang(TXT.trait, nom, ' s2-trait');
    const ap = el('div', { class: 'pc-ap' });
    const dessin = PINCEAUX.find((x) => x.nom === nom)?.apercu ?? '';
    ap.innerHTML = `<svg width="96" height="18.7" viewBox="0 0 96 18.7" fill="none" aria-hidden="true">${dessin}</svg>`;
    rt.insertBefore(ap, rt.querySelector('.s2-val'));
    // au toucher, la rangée déplie le rail des douze pinceaux (lot-PINCEAU-PEAUFINER, C-196 : il glisse ; ceux de Ma Parole ! sont des murs) ;
    // un toucher choisit : la rangée se replie sur le pinceau choisi, le trait de la fiche se refait sous les yeux (« on essaie d'abord »)
    pf.deplie(rt, () =>
      railPinceaux(rt, nom, (n) => {
        pf.ouverte = null;
        magasin.peaufiner(p.id, { trait: n }, Date.now());
      }),
    );
    liste.appendChild(rt);
    // À QUI / QUI OSE ? — un Promi « je me promets » est à soi par définition : pas de rangée ; un Chiche reçu non plus (C-192)
    // Ailleurs, « à qui » et « avec » déplient le choix des personnes (lot-GENS, la brique de la page + : on ajoute, on retire)
    const aSoi = !chiche && !s['req'] && (!p.who || /^moi$/i.test(p.who));
    if ((!aSoi || parLePlus) && !(chiche && recue(p))) {
      const r = pf.rang(chiche ? TXT.quiOse : TXT.aQui, p.who || TXT.moi);
      pf.deplie(r, () => gens(p, 'who'));
      liste.appendChild(r);
    }
    // AVEC : le compagnon d'un Chiche — vide, en pointillés (§3.3)
    const avec = typeof s['avec'] === 'string' ? s['avec'] : '';
    if (chiche) {
      const r = pf.rang(TXT.avec, avec || TXT.personne, avec ? '' : ' s2-vide');
      pf.deplie(r, () => gens(p, 'avec'));
      liste.appendChild(r);
    }
    // AVANT : le même choix que la page + (C-197)
    const ra = pf.rang(L.avant, motAvant(p, magasin.aujourdhui()));
    const choisie = s['dueChoisi'] === true;
    const on = !choisie
      ? null
      : typeof s['dueISO'] === 'string'
        ? 3
        : p.due == null && !s['enLair']
          ? 4
          : ([1, 7, 30] as (number | null)[]).indexOf(p.due) >= 0
            ? ([1, 7, 30] as (number | null)[]).indexOf(p.due)
            : null;
    pf.deplie(ra, () =>
      pf.echeance({
        r: ra,
        mots: L.echeances,
        on,
        dueISO: typeof s['dueISO'] === 'string' ? s['dueISO'] : null,
        choisit: (jours) => {
          pf.ouverte = null;
          magasin.peaufiner(p.id, { echeance: { due: jours, dueISO: null, enLair: false } }, Date.now());
        },
        date: (iso, jours) => {
          magasin.peaufiner(p.id, { echeance: { due: jours, dueISO: iso, enLair: false } }, Date.now());
          return dateQuand(new Date(iso + 'T00:00:00'), jours);
        },
        replie: () => {
          pf.ouverte = null;
          reposer();
        },
      }),
    );
    liste.appendChild(ra);
    // DANS UN CERCLE : un Chiche n'en a pas (l'inventaire)
    if (!chiche) {
      const cercles = magasin.etat().cercles;
      const rc = pf.rang(L.dansUnCercle, p.nuee ? (cercles[p.nuee] ?? p.nuee) : L.aucune);
      pf.deplie(rc, () => {
        const ch = el('div', { class: 'chips', id: 'nueeChips' });
        for (const [k, n] of [['', L.aucune] as const, ...Object.entries(cercles)]) {
          const c = el('div', { class: 'chip' + ((p.nuee ?? '') === k ? ' on' : ''), role: 'button' });
          c.textContent = n;
          surToucher(c, () => {
            pf.ouverte = null;
            magasin.peaufiner(p.id, { cercle: k || null }, Date.now());
          });
          ch.appendChild(c);
        }
        return ch;
      });
      liste.appendChild(rc);
    }
    const qui = destinataire(p);
    liste.appendChild(
      pf.note({
        lab: L.note,
        vide: L.noteVide,
        vis: qui ? TXT.visible(qui) : L.notePrivee,
        valeur: typeof s['note'] === 'string' ? s['note'] : '',
        id: 'dNote',
        change: (v) => {
          magasin.peaufiner(p.id, { note: v }, Date.now());
        },
      }),
    );
    const fichiers = Array.isArray(s['files']) ? (s['files'] as unknown[]).map(String) : [];
    liste.appendChild(
      pf.pieces({
        lab: L.pieces,
        val: L.piecesVal(fichiers.length),
        vis: qui ? TXT.visibles(qui) : L.piecesPrivees,
        ajoute: (noms) => {
          magasin.peaufiner(
            p.id,
            { fichiers: [...fichiers, ...noms.filter((n) => !fichiers.includes(n))] },
            Date.now(),
          );
        },
      }),
    );
    liste.appendChild(pf.murs(L.murs, o.couleur(p)));
    const sup = pf.rang(chiche ? TXT.supprimerChiche : TXT.supprimerPromi, '', ' v16-danger');
    const fs = o.supprimer;
    if (fs)
      surToucher(sup, () => {
        fs(p);
      });
    else sup.setAttribute('aria-disabled', 'true');
    liste.appendChild(sup);
    pf.poser(liste);
  }

  function ouvrir(): void {
    const p = o.parole();
    const k = o.cercle?.() ?? null;
    if (ouvert || (!p && !k)) return;
    ouvert = true;
    pf.ouverte = k && membresOuverts === k ? TXT.membres : null;
    // montré d'abord (la même image) : ses lignes se mesurent posées (C-341)
    corps.hidden = false;
    if (p) batir(p);
    else if (k) batirCercle(k);
    fi.classList.toggle('dpd-cercle', !p);
    corps.scrollTop = 0;
    pf.croix();
    fi.classList.add('dpd-corps-ouv');
    barre.setAttribute('aria-expanded', 'true');
    T.monter();
    retourne(true);
  }
  function fermer(anime = true): void {
    if (!ouvert) return;
    ouvert = false;
    // le clavier se retire avant que le tiroir parte : rien ne saute sous lui
    if (document.activeElement instanceof HTMLElement && corps.contains(document.activeElement))
      document.activeElement.blur();
    ajout.remettre();
    gensOuvert = null;
    gensCercle = false;
    parLePlus = false;
    barre.setAttribute('aria-expanded', 'false');
    const fin = (): void => {
      if (ouvert) return;
      corps.hidden = true;
      corps.replaceChildren();
      fi.classList.remove('dpd-corps-ouv');
      o.parti?.();
    };
    if (!anime) {
      passages.get(chevron)?.stop?.();
      passages.delete(chevron);
      T.arreter();
      fin();
      fi.classList.remove('dpd-ouv');
      return;
    }
    T.descendre(fin);
    retourne(false);
  }
  function reposer(): void {
    const p = o.parole();
    const k = o.cercle?.() ?? null;
    if (!ouvert || (!p && !k)) return;
    // calendrier ouvert : jamais rebâti (un champ retiré de la page referme le calendrier d'iOS) ; il se rebâtit à sa fermeture
    if (document.activeElement instanceof HTMLElement && corps.contains(document.activeElement)) return;
    if (p) batir(p);
    else if (k) batirCercle(k);
  }

  barre.setAttribute('aria-expanded', 'false');
  surToucher(barre, (ev) => {
    // le rond Partager garde sa fonction (lot 8)
    if (ev.target instanceof Element && ev.target.closest('.dpd-part')) return;
    if (ouvert) fermer();
    else ouvrir();
  });
  // C-134 : la sortie par un glissement vers le bas (la page en haut de sa liste), jamais par un défilement
  let glisseDe: { y: number; s: number; id: number } | null = null;
  corps.addEventListener('pointerdown', (ev) => {
    glisseDe = { y: ev.clientY, s: corps.scrollTop, id: ev.pointerId };
  });
  corps.addEventListener('pointermove', (ev) => {
    const g = glisseDe;
    if (!g || g.id !== ev.pointerId || g.s > 0) return;
    const k = fi.getBoundingClientRect().width / (fi.offsetWidth || 1) || 1;
    if ((ev.clientY - g.y) / k > SEUIL_GLISSE) {
      glisseDe = null;
      fermer();
    }
  });
  for (const t of ['pointerup', 'pointercancel'] as const)
    corps.addEventListener(t, () => {
      glisseDe = null;
    });

  function ouvrirPersonnes(): void {
    const p = o.parole();
    const k = o.cercle?.() ?? null;
    if (!p && !k) return;
    const lab = k ? TXT.membres : p?.chiche ? TXT.quiOse : TXT.aQui;
    if (ouvert) fermer(false);
    parLePlus = true;
    ouvrir();
    // la rangée des personnes, dépliée (Peaufiner se rebâtit sur elle) ; sur un Cercle, MEMBRES (C-242 : lot-V181A-CERCLE)
    pf.ouverte = lab;
    membresOuverts = k;
    if (p) batir(p);
    else if (k) batirCercle(k);
    const r = k
      ? corps.querySelector<HTMLElement>('#npMemb')
      : [...corps.querySelectorAll<HTMLElement>('.s2-reg')].find(
          (x) => (x.querySelector('.s2-lab')?.textContent ?? '').trim() === lab,
        );
    if (!r) return;
    // le panneau glisse jusqu'à elle (420 ms, aller-retour quadratique ; l'avancée bornée à 34 ms par image : une image longue ne le fait pas sauter)
    const cible = Math.max(0, Math.min(r.offsetTop - 110, corps.scrollHeight - corps.clientHeight));
    if (reduit()) {
      corps.scrollTop = cible;
      return;
    }
    const h = horloge();
    const y0 = corps.scrollTop;
    let tl = 0;
    let tp = h.maintenant();
    const pas = (): void => {
      const n = h.maintenant();
      tl += Math.min(34, n - tp);
      tp = n;
      const u = Math.min(1, tl / 420);
      corps.scrollTop = y0 + (cible - y0) * doux(u);
      if (u < 1 && ouvert) h.image(pas);
    };
    h.image(pas);
  }

  function oublier(): void {
    membresOuverts = null;
  }
  return { ouvrir, fermer, ouvert: () => ouvert, reposer, ouvrirPersonnes, oublier };
}

/**
 * le rail de LE TRAIT, déplié (le prototype : `garni()` de lot-PINCEAU-PEAUFINER) — 298 pt qui glissent, douze pastilles de 78 × 44 : leur trait
 * de 2 pt, plein (libre) ou en pointillés (Ma Parole !), à l'encre du contour de la rangée ; la choisie à la teinte du libellé ; l'échantillon
 * (60 pt) d'un pinceau libre ou choisi ; un pinceau de Ma Parole ! est un MUR (lot-V163B-PINCEAU : flou 4,8 px, trait plein, sans prise)
 */
function railPinceaux(
  r: HTMLElement,
  choisi: string,
  choisit: (nom: string) => void,
  lab: HTMLElement | null = null,
): HTMLElement {
  const gl = el('div', { class: 'pc-glisse', 'data-glisse': '1' });
  const rail = el('div', { class: 'pc-rail' });
  const B: Array<[HTMLElement, HTMLElement, HTMLElement, boolean, boolean]> = [];
  for (const p of PINCEAUX) {
    const on = p.nom === choisi;
    const montre = p.libre || on;
    const b = el('button', {
      type: 'button',
      class: 'pc-t' + (on ? ' on' : '') + (!p.libre && !on ? ' pc-mur' : ''),
      'data-t': p.nom,
    });
    b.style.borderRadius = '22px';
    b.style.background = 'transparent';
    if (p.libre) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const e = el('span', { class: 'pc-e' });
    if (montre && p.dessin)
      e.innerHTML = `<svg width="60" height="11.7" viewBox="0 0 60 11.7" fill="none" aria-hidden="true">${p.dessin}</svg>`;
    const n = el('span', { class: 'pc-n' });
    n.textContent = p.nom;
    b.append(e, n);
    B.push([b, e, n, on, p.libre]);
    surToucher(b, () => {
      // un pinceau de Ma Parole ! est un mur : il ne s'applique pas sans elle (C-196 ; sa phrase de mur : lot 8)
      if (!p.libre || on) return;
      choisit(p.nom);
    });
    rail.appendChild(b);
  }
  gl.appendChild(rail);
  // la teinte (celle du libellé) et l'encre (le contour de la rangée) se LISENT sur la rangée rendue (le prototype : « la teinte se relève à
  // l'écran, jamais dans une règle ») — rebâtie après un choix, la rangée n'est pas encore dans la page : on les lit à l'image qui suit
  const colorer = (): boolean => {
    const teinte = r.isConnected ? getComputedStyle(lab ?? r.querySelector('.s2-lab')!).color : '';
    const encre = r.isConnected ? getComputedStyle(r).borderTopColor : '';
    if (!teinte || !encre) return false;
    for (const [b, e, n, on, libre] of B) {
      const fg = on ? teinte : encre;
      b.style.border = `2px ${libre ? 'solid' : 'dashed'} ${fg}`;
      e.style.color = fg;
      n.style.color = fg;
    }
    return true;
  };
  if (!colorer())
    horloge().image(() => {
      colorer();
    });
  return gl;
}
