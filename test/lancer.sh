#!/bin/sh
# Lance une copie locale de Trident (sans vrai moteur), y installe dist/trident-fr.sh, puis teste le panneau.
# Besoins : node, python3, git, un Chrome/Chromium (CHROME=/chemin si besoin). Tout reste dans .test/.
set -eu
cd "$(dirname "$0")/.."; ICI=$PWD; T=$ICI/.test; PORT=${PORT:-8123}; mkdir -p "$T"
[ -d .amont/trident ] || sh outils/telecharger.sh
[ -d "$T/site" ] || { (cd .amont/trident/web && npm ci --no-audit --no-fund && npx vite build --outDir "$T/site" --emptyOutDir) >"$T/build.log" 2>&1; }
[ -x "$T/venv/bin/python" ] || { python3 -m venv "$T/venv"; "$T/venv/bin/pip" install -q ./.amont/trident/api 2>"$T/pip.log"; }
[ -d "$T/orca/resources/profiles" ] || { git clone -q --depth 1 --filter=blob:none --sparse -b headless-orca https://github.com/mugenoesis/Pseudorca.git "$T/orca"; git -C "$T/orca" sparse-checkout set "resources/profiles/Wanhao France"; }
rm -rf "$T/data" "$T/static"; mkdir -p "$T/data"; cp -r "$T/site" "$T/static"
TRIDENT_STATIC="$T/static" sh dist/trident-fr.sh
printf '#!/bin/sh\ncd "%s" && exec python3 test/faux-orca "$@"\n' "$ICI" > "$T/orca-slicer"; chmod +x "$T/orca-slicer"
D="$T/data"
cd .amont/trident/api
ORCA_API_ORCASLICER_BIN="$T/orca-slicer" ORCA_API_PROFILES_DIR="$T/orca/resources/profiles" ORCA_API_ORCASLICER_DATADIR="$D/o" ORCA_API_MODELS_DIR="$D/m" ORCA_API_OUTPUT_DIR="$D/out" ORCA_API_JOBSTORE_PATH="$D/j.db" ORCA_API_USERS_DB_PATH="$D/u.db" ORCA_API_PRINTERS_DB_PATH="$D/p.db" ORCA_API_STATIC_DIR="$T/static" \
  "$T/venv/bin/python" -m uvicorn app.main:app --port "$PORT" >"$T/api.log" 2>&1 &
PID=$!; trap 'kill $PID 2>/dev/null' EXIT
cd "$ICI"
for i in $(seq 40); do curl -fs -o /dev/null "http://localhost:$PORT/healthz" && break; sleep 0.5; done
URL="http://localhost:$PORT" node test/panneau.mjs
