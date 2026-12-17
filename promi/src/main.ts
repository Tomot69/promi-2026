/**
 * Le démarrage de la vraie app : l'horloge (la seule), le magasin (l'état unique), la Synchro (locale en v1), la façade du moteur, la
 * navigation, puis l'accueil (la Toile vivante, son plateau, sa barre), la page + (lot 2a)… et le Studio (lot 7a).
 *  · `?pilote=<t0>` : l'horloge en mode piloté (tests de rendu) ;
 *  · `?banc=1`      : l'app attend qu'un test lui donne son état (`window.__promi.demarrer()`) — pour comparer au prototype.
 */
import './design/polices.css';
import './design/jetons.css';
import './design/base.css';
import { installer } from './animation/horloge.ts';
import { creerMagasin } from './etat/magasin.ts';
import { poserSourceMode } from './etat/mode.ts';
import { minuit } from './metier/relecture.ts';
import { CLE_BAC, CLE_ETAT, stockageLocal } from './donnees/stockage.ts';
import { premierLancement } from './metier/premier-lancement.ts';
import { monterGuide, type Guide } from './ecrans/guide/guide.ts';
import { monterOnboarding, type Onboarding } from './ecrans/onboarding/onboarding.ts';
import { creerFacade } from './moteur/facade.ts';
import { synchroLocale } from './synchro/synchro.ts';
import { monterToile } from './ecrans/toile.ts';
import { monterAccueil, type Accueil } from './ecrans/accueil/accueil.ts';
import { monterPagePlus, type PagePlus } from './ecrans/page-plus/page-plus.ts';
import { monterFiche, type Fiche } from './ecrans/fiche/fiche.ts';
import { monterIndex, type Index } from './ecrans/index/index.ts';
import { monterFil, type Fil } from './ecrans/fil/fil.ts';
import { monterPersonne, type Personne } from './ecrans/personne/personne.ts';
import { monterAura, type Aura } from './ecrans/aura/aura.ts';
import { monterAideAura, type AideAura } from './ecrans/aura/aide.ts';
import { monterPartager, type Partager } from './ecrans/partager/partager.ts';
import { monterStudio, type Studio } from './ecrans/studio/studio.ts';
import { monterReglages, type Reglages } from './ecrans/reglages/reglages.ts';
import { monterCompte } from './ecrans/compte/compte.ts';
import { monterSoutien } from './ecrans/reglages/soutien.ts';
import { monterPagesReglages } from './ecrans/reglages/pages.ts';
import { versPrototype } from './donnees/migrations/prototype.ts';
import { monterMaParole } from './ecrans/ma-parole/ma-parole.ts';
import { composerCapitales } from './ecrans/liste/ecran-liste.ts';
import { achatsLocaux } from './natif/achats.ts';
import { monterToileVente } from './ecrans/ma-parole/toile-vente.ts';
import { creerNavigation } from './navigation/navigation.ts';
import { chargerPolices } from './design/polices.ts';
import { chargerTrace } from './animation/trace/trace.ts';
import { chargerFlaques } from './animation/flaques/flaques.ts';
import { poserTranslucides } from './design/translucides.ts';
import { noterLancement, releverPendant } from './animation/releve.ts';

// les teintes translucides des jetons (`--tr-…`), posées avant tout écran
poserTranslucides();

const q = new URLSearchParams(location.search);
// R3 : la version construite et le fichier du script, écrits au démarrage — sur l'iPhone, la version installée se relit dans le stockage
try {
  localStorage.setItem(
    'promi_version',
    `${__PROMI_VERSION__} ${new URL(import.meta.url).pathname.split('/').pop() ?? ''} ${new Date().toISOString()}`,
  );
} catch {
  /* stockage refusé : rien */
}
const pilote = q.get('pilote');
const h = installer(pilote != null ? 'pilote' : 'reel', pilote != null ? +pilote || 0 : 0);
// C-160 : `?jour=+N` avance aujourd'hui de N jours pour la page (jamais mémorisé) — une échéance se juge sans attendre
const decalJour = Number(q.get('jour') ?? 0) || 0;
// le bac à sable (`npm run ios:bac`) : son état vit sous sa propre clé — celui de Tom n'est ni lu ni écrit
// lot 9 (Tom, 14 déc. 2026 : « prépare le bac à sable pour qu'il voie l'onboarding ») — le bac est une app à part (« Promi bac », son propre identifiant :
// ses propres données) ; il repart de zéro à chaque lancement, l'onboarding s'y joue chaque fois. L'app de Tom n'est ni lue ni écrite.
if (__PROMI_BAC__)
  try {
    localStorage.removeItem(CLE_BAC);
  } catch {
    /* stockage refusé : rien */
  }
const stockage = stockageLocal(__PROMI_BAC__ ? CLE_BAC : CLE_ETAT);
// le stockage était vierge à l'ouverture : le seul lancement où le thème n'a jamais été choisi (le prototype : `promi_theme` absent)
const vierge = stockage.lire() == null;
const magasin = creerMagasin(stockage, () => {
  const d = minuit();
  d.setDate(d.getDate() + decalJour);
  return d;
});
// C-160 : au retour au premier plan, les échéances sont recomptées (une parole peut avoir passé sa date pendant la nuit)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') magasin.recompter();
});
poserSourceMode(magasin);
const facade = creerFacade(magasin);
const synchro = synchroLocale();
const nav = creerNavigation(() => h.maintenant());
let accueil: Accueil | null = null;
let pagePlus: PagePlus | null = null;
let fiche: Fiche | null = null;
let index: Index | null = null;
let fil: Fil | null = null;
let personne: Personne | null = null;
let aura: Aura | null = null;
let aideAura: AideAura | null = null;
let partager: Partager | null = null;
let studio: Studio | null = null;
let reglages: Reglages | null = null;
let onboarding: Onboarding | null = null;
let guide: Guide | undefined;

/**
 * LE REPOS (R1, C-350) : l'accueil seul à l'écran, aucun doigt ni touche depuis 900 ms, rien qui s'anime (ni par l'horloge, ni par une transition)
 * depuis 150 ms — le seul moment où la Pelote de la prochaine ouverture se prépare
 */
/** (150 ms : au lancement, entre la Toile posée et son frémissement — 1,5 s —, il faut le temps de finir) */
const CALME_MS = 150;
/** aucun doigt encore */
let tDoigt = -Infinity;
/** les doigts posés (un doigt posé sans bouger ne dit plus rien après 900 ms : il compte quand même) */
const doigts = new Set<number>();
let tAnime = 0;
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'input', 'wheel'])
  document.addEventListener(
    t,
    (e) => {
      tDoigt = h.maintenant();
      if (e instanceof PointerEvent) {
        if (e.type === 'pointerdown') doigts.add(e.pointerId);
        else if (e.type !== 'pointermove') doigts.delete(e.pointerId);
      }
    },
    { capture: true, passive: true },
  );
function repos(): boolean {
  const t = h.maintenant();
  const seul =
    !document.hidden &&
    !onboarding?.actif() &&
    !guide?.actif() &&
    ![index, fil, personne, aura, aideAura, partager, studio, reglages].some((e) => e?.ouvert()) &&
    ['detailPoster', 'createSheet'].every((i) => document.getElementById(i)?.hidden !== false);
  const anime =
    !h.libre() ||
    document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity);
  if (anime || !seul) tAnime = t;
  if (document.hidden) doigts.clear();
  return seul && !anime && !doigts.size && t - tDoigt > 900 && t - tAnime > CALME_MS;
}

/**
 * L'IMPORT D'UN ÉTAT EST UN GESTE D'OUTIL, JAMAIS UN EFFET DU LANCEMENT (Tom, 13 déc. 2026, lot 9 : « retire le réimport de L0 »). Une construction
 * ordinaire n'embarque rien et n'importe rien : installée par-dessus un état, elle ne le lit ni ne l'écrit ; installée à neuf, c'est un premier
 * lancement. Seule une construction faite pour importer (`npm run ios:importer` : l'outil `embarquer-etat`, puis `IMPORTER=1`) porte un export et
 * le pose, une fois par export (sa signature est gardée). Dans une construction ordinaire, la branche est retirée à la construction : l'export
 * n'est pas dans le paquet (tests/rendu/demarrage.spec).
 */
const CLE_EMBARQUE = 'promi.l0.embarque';
async function demarrer(o: { accueil?: boolean } = {}): Promise<void> {
  if (__PROMI_IMPORTER__ && q.get('banc') == null) {
    const m = import.meta.glob('./donnees/etat-embarque.json', { import: 'default' });
    const f = m['./donnees/etat-embarque.json'];
    const x = f ? await f() : null;
    const sig = x ? JSON.stringify(x).length + ':' + String((x as { quand?: unknown }).quand) : null;
    if (x && sig !== localStorage.getItem(CLE_EMBARQUE)) {
      magasin.importer(x);
      localStorage.setItem(CLE_EMBARQUE, sig!);
    }
  }
  // v118 (Tom, le Zzz) : le tout premier lancement est en CLAIR (le prototype : `promi_theme` absent → light) — une seule fois, stockage vierge :
  // un thème choisi ensuite n'est jamais repris ; jamais sur un état qui porte quelque chose (le verrou, C-073)
  if (q.get('banc') == null && vierge && premierLancement(magasin.etat())) magasin.choisirTheme('clair');
  // lot 9 (C-380) : l'onboarding, au tout premier lancement seulement (le verrou, C-073) — au banc, seulement quand un test le demande (`&onb=1`)
  const onb = q.get('banc') == null ? vierge && premierLancement(magasin.etat()) : q.get('onb') === '1';
  await chargerPolices();
  const app = document.getElementById('app');
  if (!app) throw new Error('#app manquant');
  // C-350 (lot 6e) : la Toile ne frémit qu'une fois la Pelote préparée (le premier mouvement de l'app attend ce qui ne se découpe pas)
  const prepare = q.get('banc') == null || q.get('pelote') === '1';
  monterToile(
    app,
    magasin,
    facade,
    nav,
    // la préparation du LANCEMENT seulement : l'Aura ouverte la consomme (sinon la Toile attendait le plafond de 4 s — relevé de l'iPhone, 2 déc.)
    () => prepare && !!aura && !aura.ouvert() && aura.pelote().avance().debuts <= 1 && !aura.pelote().avance().prete,
    () => {
      if (q.get('banc') == null) noterLancement('Lancement : premier mouvement', performance.now());
    },
  );
  // R3 (lot 6e) : le lancement, sur l'iPhone — de la vue web à la première image animée de la Toile
  if (q.get('banc') == null)
    h.image(() => {
      noterLancement('Lancement : première image animée', performance.now());
    });
  // les bancs de la Toile seule (banc-rendu, entrées du moteur) la jugent sans l'accueil : `demarrer({ accueil: false })`
  if (o.accueil !== false) {
    accueil = monterAccueil(facade, magasin, nav);
    pagePlus = monterPagePlus(facade, magasin, nav);
    index = monterIndex(facade, magasin, nav);
    fil = monterFil(facade, magasin, nav);
    aura = monterAura(facade, magasin, nav, repos);
    // C-384 (Tom, 15 déc. 2026) : au premier lancement d'une version (la marque de chauffe absente), la carte graphique se chauffe ICI, avant la
    // première image de l'app — l'écran de lancement est encore là ; sinon elle gelait une image de 644 à 1 000 ms au premier lancement après une
    // installation (relevé de l'iPhone, 14 et 15 déc.), sur l'accueil ou pendant l'onboarding. Aux lancements suivants, rien ne change.
    if (q.get('banc') == null || q.get('chauffe') === '1') {
      let marque: string | null = null;
      try {
        marque = localStorage.getItem('promi_chauffe_gl');
      } catch {
        /* stockage refusé : on chauffe */
      }
      if (marque !== __PROMI_VERSION__) {
        const t0 = performance.now();
        const ms = aura.pelote().chauffer();
        try {
          localStorage.setItem('promi_chauffe_gl', __PROMI_VERSION__);
        } catch {
          /* rien */
        }
        noterLancement(
          `Lancement : chauffe de la carte graphique avant la première image (${ms < 0 ? 'rien à faire' : 'faite'})`,
          performance.now() - t0,
        );
      }
    }
    aideAura = monterAideAura(facade, nav, aura);
    personne = monterPersonne(facade, magasin, nav);
    partager = monterPartager(facade, magasin, nav, { pelote: () => aura?.pelote() ?? null });
    // C-371 : la première plume de Ramage se prépare au repos, une fois la Pelote prête (l'Aura d'abord : ses Workers relancent la Toile, qui ne vit plus
    // au repos 5 s après chaque réponse) ; le banc ne la prépare que quand un test le demande (`&ramage=1`, comme `&pelote=1`)
    const ramage = q.get('banc') == null || q.get('ramage') === '1';
    studio = monterStudio(
      facade,
      magasin,
      nav,
      () => ramage && repos() && (q.get('banc') != null || !!aura?.pelote().avance().prete),
    );
    fiche = monterFiche(facade, magasin, nav);
    // lot 8 : les Réglages ; la porte `compte` (« Garder ta Toile » : le panneau de l'onboarding, un seul code)
    const pa = partager;
    reglages = monterReglages(facade, magasin, nav, {
      inviter: () => {
        pa.inviter();
      },
    });
    const porteCompte = monterCompte(facade.appareil(), facade, magasin, nav);
    // lot 8, étape 2 : Soutenir (les achats : l'implémentation locale tant que les comptes payants de Tom ne sont pas ouverts — RevenueCat ensuite)
    const achats = achatsLocaux();
    // la Toile de vente (lot-CERCLE-TOILE) : une seule, portée par Soutenir et par Ma Parole ! ; son bâti de fond ne tourne qu'au repos
    const toileVente = monterToileVente(facade, magasin, repos);
    monterSoutien(facade.appareil(), nav, achats, { toileVente });
    monterMaParole(facade.appareil(), nav, porteCompte, { toileVente });
    // lot 8b : les pages des rangées des Réglages (le légal, À propos, la Vie privée, les Notifications)
    monterPagesReglages(facade.appareil(), nav, {
      version: __PROMI_VERSION__,
      nbParoles: () => magasin.etat().paroles.length,
      exporter: () => {
        // l'export du prototype (`#pvExport`, l. 3642) : `{promises, NUE, NUEEMEM, PEOPLE}`, indenté de 2
        const st = JSON.parse(versPrototype(magasin.etat())['promi_state'] ?? '{}') as Record<string, unknown>;
        return JSON.stringify(
          { promises: st['promises'], NUE: st['NUE'], NUEEMEM: st['NUEEMEM'], PEOPLE: st['PEOPLE'] },
          null,
          2,
        );
      },
      notifs: () => magasin.etat().reglages.notifOn,
      choisirNotifs: (on) => {
        magasin.choisirNotifs(on);
      },
    });
    // le guide de fin de parcours (lot 9, étape 3) : l'onboarding fini l'appelle ; il reprend au lancement s'il n'a pas été vu (« studio ») ; `?guide=1`
    const ac = accueil;
    const st = studio;
    guide = monterGuide(facade.appareil(), facade, magasin, nav, {
      ecran: () => {
        if (onboarding?.actif()) return 'onboarding';
        const ouvert = (
          [
            ['index', index],
            ['fil', fil],
            ['personne', personne],
            ['aura', aura],
            ['aideAura', aideAura],
            ['partager', partager],
            ['studio', studio],
            ['reglages', reglages],
          ] as const
        ).find(([, e]) => e?.ouvert());
        if (ouvert) return ouvert[0];
        return ['detailPoster', 'createSheet'].find((i) => document.getElementById(i)?.hidden === false) ?? '';
      },
      doigts: () => doigts.size,
      menuOuvert: () => ac.choix.classList.contains('ouvert'),
      ouvrirMenu: () => {
        ac.ouvrirMenu();
      },
      studioOuvert: () => st.ouvert(),
      studioSorti: () => document.getElementById('studioScreen')?.hidden !== false,
      pagePlusVue: () => document.getElementById('createSheet')?.hidden === false,
      partagerVu: () => document.getElementById('shareScreen')?.hidden === false,
    });
    const g = guide;
    // lot 8b : « Revoir la présentation » (le prototype : `#replayOnb` → `obReplay`, `demarrer(true)`) — la présentation rejouée sur les données de
    // Tom, sans en rien retirer ; la fin rejoue le guide (`_guide.attend(true)`). Les Réglages se referment d'abord (le prototype : `closeAll`)
    nav.poser('presentation', () => {
      if (onboarding?.actif()) return;
      reglages?.fermer();
      onboarding = monterOnboarding(
        facade.appareil(),
        magasin,
        facade,
        () => {
          g.attend(true);
        },
        { rejeu: true },
      );
      const o3 = onboarding;
      if (q.get('banc') == null) releverPendant('Onboarding : présentation revue', () => o3.actif());
    });
    if (onb) {
      onboarding = monterOnboarding(facade.appareil(), magasin, facade, () => {
        g.attend();
        // (Tom, 15 déc., nuit : « après ses 5 minutes, les images au-delà de 33 ms pendant l'onboarding et le guide ») — chaque image du guide, de son
        // attente à sa fin (le relevé de l'iPhone)
        if (q.get('banc') == null) releverPendant('Guide : de son attente à sa fin', () => g.actif());
      });
      // C-384 : chaque image de l'onboarding, de la première à sa fin (le relevé de l'iPhone)
      const o2 = onboarding;
      if (q.get('banc') == null) releverPendant('Onboarding : premier lancement', () => o2.actif());
    } else if (q.get('guide') === '1')
      h.minuteur(() => {
        g.attend(true);
      }, 1500);
    else if (
      q.get('banc') == null &&
      magasin.etat().autres['promi_guide'] === 'studio' &&
      magasin.etat().autres['promi_onb'] === '1'
    )
      h.minuteur(() => {
        g.attend(true);
        releverPendant('Guide : de son attente à sa fin (reprise au lancement)', () => g.actif());
      }, 1200);
    // C-350 : la Pelote se prépare au repos ; le banc ne la prépare que quand un test le demande (`&pelote=1`)
    if (q.get('banc') == null || q.get('pelote') === '1') aura.preparer();
  }
  void synchro.pousser(magasin.etat());
}

declare global {
  interface Window {
    __promi?: unknown;
  }
}

if (q.get('banc') != null) {
  // les tests : le magasin, la façade, l'horloge, et les modules repris (le tracé et les flaques ne servent encore aucun écran en L0)
  window.__promi = {
    magasin,
    facade,
    horloge: h,
    nav,
    accueil: () => accueil,
    pagePlus: () => pagePlus,
    fiche: () => fiche,
    onboarding: () => onboarding,
    guide: () => guide ?? null,
    index: () => index,
    fil: () => fil,
    personne: () => personne,
    aura: () => aura,
    aideAura: () => aideAura,
    partager: () => partager,
    studio: () => studio,
    reglages: () => reglages,
    demarrer,
    // le banc des capitales accentuées (lot 8) : le composant lui-même
    capitales: composerCapitales,
    chargerTrace,
    chargerFlaques,
  };
} else {
  void demarrer();
}
