#!/bin/sh
# LA PORTE RAPIDE (chef de chantier, 16 déc. 2026) — 45 min au plus ; c'est ELLE qui autorise une installation (la porte complète, `npm run porte`, passe
# la nuit, sous caffeinate, 2 ouvriers au plus, jamais pendant la compilation d'un autre projet ; son résultat ouvre le rapport du lendemain).
# Dans l'ordre : vérifier (jetons, types, lint, format, unitaires — dont « jamais rm ») · construire (l'état du banc embarqué, comme la CI) · les tests au
# pixel et au geste des ÉCRANS TOUCHÉS ET DE LEURS VOISINS (la liste ECRANS, écrite ici, se met à jour à chaque lot) · leurs durées (@duree), seules ·
# l'ÉCHANTILLON ÉCRIT DU SOCLE (SOCLE) · les sondes de ces écrans (quatre parts). Une porte rouge n'autorise pas l'installation.
#   npm run porte:rapide
set -u
cd "$(dirname "$0")/.." || exit 2
# ── LE LOT DU 16 DÉC. (soir) : la source unique du mode (C-390) — tous les écrans qui lisaient le mode ; Partager ; leurs voisins : le Studio ──
ECRANS="tests/rendu/mode.spec.ts tests/rendu/partager.spec.ts tests/rendu/partager-identite.spec.ts tests/rendu/aura.spec.ts tests/rendu/personne.spec.ts tests/rendu/studio.spec.ts"
SONDES_DE="mode partager partager-identite studio"
SOCLE="couleurs : chaque écran porté|joignable : chaque élément|écrans : chaque écran porté|flash : rien ne paraît|superposition : deux textes|aspect A : chaque morceau|changements secs : aucun texte|le contrôle qui touche|aucun bouton n’attend"
D=porte-resultats
mkdir -p "$D"
J="$D/porte-rapide-$(date +%Y-%m-%d-%H%M).log"
: > "$J"
dire() { echo "$*" | tee -a "$J"; }
charge() { sysctl -n vm.loadavg | awk '{print $2}'; }
attendu=0
while [ "$(charge | awk '{print ($1 > 8)}')" = 1 ]; do
  [ "$attendu" -ge "${PORTE_ATTENTE:-600}" ] && { dire "charge du Mac $(charge) au-delà de 8 depuis $((attendu / 60)) min : porte NON PASSÉE"; exit 3; }
  sleep 30
  attendu=$((attendu + 30))
done
dire "porte rapide · $(git rev-parse --short HEAD)$(git diff --quiet HEAD -- . || echo ' + modifs') · $(date '+%d/%m %H:%M') · charge $(charge)"
T0=$(date +%s)
rouge=0
etape() {
  nom=$1
  shift
  t=$(date +%s)
  echo "── $nom" >> "$J.detail"
  "$@" >> "$J.detail" 2>&1
  r=$?
  [ $r = 0 ] && v=VERT || { v=ROUGE; rouge=1; }
  dire "$nom : $v ($(( ($(date +%s) - t) / 60 )) min $(( ($(date +%s) - t) % 60 )) s, charge $(charge))"
}
E=src/donnees/etat-embarque.json
[ -f "$E" ] && [ ! -f "$D/.etat-embarque-avant.json" ] && cp "$E" "$D/.etat-embarque-avant.json"
etape "vérifier (jetons, types, lint, format, unitaires)" npm run verifier
node outils/embarquer-etat.ts ../banc-etats/etat-25.json >> "$J.detail" 2>&1
etape "construire" npm run construire
# shellcheck disable=SC2086
etape "les écrans touchés et leurs voisins, au pixel et au geste, 2 ouvriers" npx playwright test $ECRANS --grep-invert "@duree" --workers=2 --retries=0
# shellcheck disable=SC2086
etape "leurs durées (@duree), seules, 1 ouvrier" npx playwright test $ECRANS --grep "@duree" --workers=1 --retries=0 --pass-with-no-tests
etape "l'échantillon écrit du socle, 2 ouvriers" npx playwright test tests/rendu/socle-1.spec.ts tests/rendu/socle-2.spec.ts --grep "$SOCLE" --workers=2 --retries=0
t=$(date +%s)
npx vite preview --port 5180 --strictPort >> "$J.detail" 2>&1 &
SV1=$!
python3 -m http.server 8753 --bind 127.0.0.1 --directory .. >> "$J.detail" 2>&1 &
SV2=$!
n=0
until curl -s -o /dev/null http://127.0.0.1:5180/ && curl -s -o /dev/null http://127.0.0.1:8753/app.html; do sleep 1; n=$((n + 1)); [ $n -ge 60 ] && break; done
NOMS=$(for f in $SONDES_DE; do node -e "for (const s of require('./tests/rendu/sondes/$f.json')) console.log(s.nom)"; done)
P=""
for k in 1 2 3 4; do
  # shellcheck disable=SC2086
  PROMI_ETAT=banc-etats/etat-25.json node outils/sondes.ts --part=$k/4 $NOMS > "$J.sondes-$k" 2>&1 &
  P="$P $!"
done
s=0
for p in $P; do wait "$p" || s=1; done
for k in 1 2 3 4; do tail -1 "$J.sondes-$k" >> "$J.detail"; done
kill "$SV1" "$SV2" 2>/dev/null
for q in 5180 8753; do kill $(lsof -nP -iTCP:$q -sTCP:LISTEN -t) 2>/dev/null; done
[ $s = 0 ] && v=VERT || { v=ROUGE; rouge=1; }
dire "les sondes de ces écrans (4 parts) : $v ($(( ($(date +%s) - t) / 60 )) min, $(cat "$J".sondes-* | grep -c '^PRISE') prises, $(cat "$J".sondes-* | grep -cE 'RATÉE') ratées)"
[ -f "$D/.etat-embarque-avant.json" ] && mv "$D/.etat-embarque-avant.json" "$E"
M=$(( ($(date +%s) - T0) / 60 ))
[ "$M" -gt 45 ] && dire "⚠ au-delà de 45 min ($M min)"
dire "PORTE RAPIDE $([ $rouge = 0 ] && echo VERTE || echo ROUGE) — $M min"
exit $rouge
