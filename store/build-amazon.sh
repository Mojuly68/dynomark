#!/usr/bin/env bash
# Builds the signed Amazon Appstore APK. Run from anywhere:  bash send-app/store/build-amazon.sh
# Signing: the same upload key as Google Play (%USERPROFILE%\.dynomark-signing, outside the project).
# The values below are public app settings (they ship inside the app); Supabase settings are read from codemagic.yaml.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PATH:$(cygpath -u "$LOCALAPPDATA")/Programs/node"
export JAVA_HOME="$(cygpath -m "$LOCALAPPDATA")/Programs/jdk-21.0.13.1+2"
setting() { grep -m1 -E "^ +$1:" codemagic.yaml | sed -E 's/^[^:]+: *//; s/ +#.*//; s/^"//; s/"? *\r?$//'; }
export VITE_SUPABASE_URL="$(setting VITE_SUPABASE_URL)" VITE_SUPABASE_ANON_KEY="$(setting VITE_SUPABASE_ANON_KEY)" VITE_PARTNERS="$(setting VITE_PARTNERS)"
export VITE_STORE=amazon VITE_PRO_PREVIEW=false
export VITE_RC_AMAZON_KEY=amzn_VcRwwUPhtaRnNSpbnXAhWHKcAJZ
[ -f android/app/src/amazon/assets/AppstoreAuthenticationKey.pem ] || echo "WARNING: Amazon public key is missing, so purchases will fail (CERT_NOT_FOUND)."
npm run build
npx cap sync android
cd android
./gradlew.bat assembleRelease -PamazonStore --no-daemon -q
ls -l "$(cygpath -u "$LOCALAPPDATA")/dynomark-build/app/outputs/apk/release/app-release.apk"
