#!/usr/bin/env bash
# Signature fixe de l'APK : sans elle, Android refuse d'installer une mise à jour par-dessus l'ancienne version.
# La clé est gardée chiffrée dans le dépôt (signature.p12.enc). Seule la phrase secrète de GitHub
# (Settings > Secrets and variables > Actions > SIGNATURE_PHRASE) permet de l'ouvrir. Perdre l'une ou l'autre
# oblige tout le monde à désinstaller l'app une fois.
#   signature.sh preparer         pose la clé là où Gradle la cherche ; la crée si elle n'existe pas (jamais sur main)
#   signature.sh verifier <apk>   échoue si l'APK n'est pas signé avec cette clé
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ENC="${SIGNATURE_ENC:-$DIR/signature.p12.enc}"; EMPREINTE="${SIGNATURE_SHA:-$DIR/signature.sha256}"
STORE="${SIGNATURE_STORE:-$HOME/.android/debug.keystore}"
chiffre() { openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -pass env:SIGNATURE_PHRASE "$@"; }
empreinte() { keytool -exportcert -keystore "$STORE" -storepass android -alias androiddebugkey 2>/dev/null | sha256sum | cut -d' ' -f1; }
case "${1:-}" in
  preparer)
    if [ -z "${SIGNATURE_PHRASE:-}" ]; then
      [ "${GITHUB_REF:-}" = refs/heads/main ] && { echo "::error::Secret SIGNATURE_PHRASE absent : APK non publié, l'ancien reste en place."; exit 1; }
      echo "::warning::Secret SIGNATURE_PHRASE absent : APK d'essai signé avec une clé jetable."; exit 0
    fi
    [ "${#SIGNATURE_PHRASE}" -ge 24 ] || { echo "::error::SIGNATURE_PHRASE doit avoir au moins 24 caractères : la clé chiffrée est publique."; exit 1; }
    mkdir -p "$(dirname "$STORE")"; umask 077
    if [ ! -f "$ENC" ]; then
      [ "${GITHUB_REF:-}" = refs/heads/main ] && { echo "::error::Clé de signature absente du dépôt."; exit 1; }
      rm -f "$STORE"
      keytool -genkeypair -keystore "$STORE" -storetype PKCS12 -storepass android -keypass android -alias androiddebugkey \
        -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=Lifespan" >/dev/null 2>&1
      chiffre -salt -in "$STORE" -out "$ENC"; empreinte > "$EMPREINTE"; echo "Clé de signature créée."
    fi
    chiffre -d -in "$ENC" -out "$STORE" 2>/dev/null || { echo "::error::SIGNATURE_PHRASE n'ouvre pas la clé de signature."; exit 1; }
    [ "$(empreinte)" = "$(cat "$EMPREINTE")" ] || { echo "::error::La clé ouverte n'est pas la bonne."; exit 1; }
    echo "Clé de signature prête : $(cat "$EMPREINTE")" ;;
  verifier)
    [ -n "${SIGNATURE_PHRASE:-}" ] || { echo "Clé jetable : rien à vérifier."; exit 0; }
    OUTIL="${APKSIGNER:-$(ls "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)}"
    VU="$("$OUTIL" verify --print-certs "$2" | sed -n 's/.*certificate SHA-256 digest: //p' | head -1)"
    [ "$VU" = "$(cat "$EMPREINTE")" ] || { echo "::error::APK signé avec une autre clé ($VU)."; exit 1; }
    echo "APK signé avec la clé fixe." ;;
  *) echo "usage : signature.sh preparer | verifier <apk>"; exit 2 ;;
esac
