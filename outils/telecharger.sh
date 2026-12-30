#!/bin/sh
# Récupère les fichiers d'origine (OrcaSlicer, Pseudorca, Trident) aux versions indiquées ici.
# Pour suivre une nouvelle version : changer le commit, relancer ce script, puis outils/construire.sh.
set -eu
PSEUDORCA=d27b1cd5498417dbe6d16b25daffae31a4ca2594
ORCASLICER=9eea0dd39e6a5918b06cc0af3d95444bc6433d7d
TRIDENT=f7139b342ad5c82dd78ff8b41baade16b78d9748
cd "$(dirname "$0")/.."; mkdir -p .amont
R=https://raw.githubusercontent.com
get() { curl -fsSL -o ".amont/$2" "$1"; echo "  $2"; }
get $R/mugenoesis/Pseudorca/$PSEUDORCA/src/libslic3r/PrintConfig.cpp PrintConfig.cpp
get $R/mugenoesis/Pseudorca/$PSEUDORCA/src/libslic3r/PrintConfig.hpp PrintConfig.hpp
get $R/mugenoesis/Pseudorca/$PSEUDORCA/src/slic3r/GUI/Tab.cpp Tab.cpp
get $R/mugenoesis/Pseudorca/$PSEUDORCA/src/slic3r/GUI/ConfigManipulation.cpp ConfigManipulation.cpp
get $R/mugenoesis/Pseudorca/$PSEUDORCA/localization/i18n/fr/OrcaSlicer_fr.po fr-pseudorca.po
get $R/OrcaSlicer/OrcaSlicer/$ORCASLICER/localization/i18n/fr/OrcaSlicer_fr.po fr-orcaslicer.po
if [ ! -d .amont/trident ] || [ "$(git -C .amont/trident rev-parse HEAD)" != "$TRIDENT" ]; then
  rm -rf .amont/trident; git init -q .amont/trident
  git -C .amont/trident fetch -q --depth 1 https://github.com/mugenoesis/Trident.git $TRIDENT
  git -C .amont/trident checkout -q FETCH_HEAD
fi
echo "  trident/"
