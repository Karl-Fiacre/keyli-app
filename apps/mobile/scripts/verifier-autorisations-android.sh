#!/usr/bin/env bash
# Assemble le manifeste Android final (après « expo prebuild ») et s'arrête
# s'il contient une autorisation que Keyli ne peut pas justifier à Google.
set -euo pipefail
cd "$(dirname "$0")/../android"
./gradlew :app:processReleaseMainManifest
MANIFESTE=$(find app/build/intermediates -path '*release*' -path '*processReleaseMainManifest*' -name AndroidManifest.xml | head -1)
if [ -z "$MANIFESTE" ]; then
  echo "Manifeste final introuvable"
  exit 1
fi
echo "Autorisations de $MANIFESTE :"
grep -oE 'uses-permission[^>]*android:name="[^"]+"' "$MANIFESTE" | grep -oE '"[^"]+"' | sort -u
echo "Types de services :"
grep -oE 'foregroundServiceType="[^"]+"' "$MANIFESTE" | sort -u || true
if grep -qiE 'MEDIA_PROJECTION|mediaProjection' "$MANIFESTE"; then
  echo "ERREUR : le partage d'écran d'Agora est encore présent."
  exit 1
fi
echo "Aucune trace du partage d'écran."
