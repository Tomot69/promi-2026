# TOM PEUT UTILISER L'APP 5 MINUTES — le lot 9, étape 1 (le premier lancement), à vérifier sur l'iPhone, dans l'app « Promi »

**Commit `bc10f56`** (le dernier commit de l'étape 1 ; non installé le 13 déc. : la CI n'était pas entièrement verte) (la version installée se lit sur le téléphone : `sh outils/version-iphone.sh`). Pour chaque point : **tenu**, **non tenu** ou **non vu**.
Cette étape ne change RIEN à l'écran pour une app qui porte déjà des données : elle pose le verrou de l'onboarding et le bac à sable. L'onboarding
lui-même (prénom, parole, trait, « Promi planté ! », le compte) est l'étape 2, et le guide l'étape 3 (PLAN-APP.md, lot 9 (d)).

1. **Ton app est intacte** — tes 6 paroles, tes 2 Cercles, ton monde et ton thème (sombre) sont là ; ni onboarding ni guide ne paraissent.
2. **Tout marche comme hier** — l'Aura et sa Pelote, le Studio (Ramage figé), Partager, une fiche : rien n'a changé.

Relu sur le Mac avant l'installation (13 déc.) : ton état exporté dans `etats/app-iphone-2026-12-13-avant-lot9/` (6 paroles, 2 Cercles, `promi_onb` = 1).
Le bac à sable (`npm run ios:bac`) n'est PAS installé : il servira à te montrer l'onboarding quand l'étape 2 sera là, sans toucher à ton état.
