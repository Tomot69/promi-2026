#!/bin/sh
# R3 — LES RELEVÉS D'ANIMATION DE L'iPHONE (src/animation/releve.ts), lus dans le stockage de l'app : une ligne par animation relevée.
# Usage : sh outils/releve-iphone.sh [id de l'appareil]
APPAREIL="${1:-9DC7D3E2-75F8-56AD-8015-2F4498E9B8BD}"
D="$(mktemp -d)"
xcrun devicectl device copy from --device "$APPAREIL" --domain-type appDataContainer --domain-identifier fr.autier.promi \
  --source Library/WebKit/WebsiteData --destination "$D" >/dev/null 2>&1 || { echo "copie impossible (l'iPhone est-il branché et déverrouillé ?)"; exit 1; }
B="$(find "$D" -name localstorage.sqlite3 | head -1)"
[ -n "$B" ] || { echo "aucun stockage trouvé"; exit 1; }
sqlite3 "$B" "select hex(value) from ItemTable where key='promi_releve';" | xxd -r -p | iconv -f UTF-16LE -t UTF-8 | sed 's/},{/},\
{/g'
echo
echo "RENDU DE LA PELOTE (C-338)"
sqlite3 "$B" "select hex(value) from ItemTable where key='promi_rendu';" | xxd -r -p | iconv -f UTF-16LE -t UTF-8
echo
echo "ÉTAPES DE CRÉATION (C-336)"
sqlite3 "$B" "select hex(value) from ItemTable where key='promi_etapes';" | xxd -r -p | iconv -f UTF-16LE -t UTF-8 | tr ',' '\n'
echo
/usr/bin/trash "$D"   # jamais rm (chef de chantier, 4 déc. 2026) : la corbeille
