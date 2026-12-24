#!/usr/bin/env bash
# Signature fixe de l'APK : sans elle, Android refuse d'installer une mise à jour par-dessus l'ancienne version.
# La clé n'est jamais dans le dépôt, qui est public. Elle est chiffrée, dans une version GitHub laissée en
# BROUILLON (« signature-privee »), visible seulement des comptes qui peuvent écrire dans le dépôt.
# La phrase secrète (Settings > Secrets and variables > Actions > SIGNATURE_PHRASE) l'ouvre.
# Ne jamais publier ni supprimer ce brouillon : perdre la clé oblige à désinstaller l'app une fois.
#   signature.sh preparer         pose la clé là où Gradle la cherche ; la crée si elle n'existe pas (jamais sur main)
#   signature.sh verifier <apk>   échoue si l'APK n'est pas signé avec la clé attendue (signature.sha256)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
EMPREINTE="${SIGNATURE_SHA:-$DIR/signature.sha256}"
STORE="${SIGNATURE_STORE:-$HOME/.android/debug.keystore}"
NOM=signature-privee; FICHIER=signature.p12.enc; DEPOT="${GITHUB_REPOSITORY:-}"
erreur() { echo "::error::$1"; exit 1; }
sur_main() { [ "${GITHUB_REF:-}" = refs/heads/main ]; }
chiffre() { openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -pass env:SIGNATURE_PHRASE "$@"; }
empreinte() { keytool -exportcert -keystore "$STORE" -storepass android -alias androiddebugkey 2>/dev/null | sha256sum | cut -d' ' -f1; }
# « brouillon id-de-la-version id-du-fichier », ou rien si elle n'existe pas
coffre() { gh api "repos/$DEPOT/releases?per_page=100" --jq ".[] | select(.tag_name==\"$NOM\") | \"\(.draft) \(.id) \([.assets[] | select(.name==\"$FICHIER\") | .id][0] // \"\")\""; }
case "${1:-}" in
  preparer)
    if [ -z "${SIGNATURE_PHRASE:-}" ]; then
      sur_main && erreur "Secret SIGNATURE_PHRASE absent : APK non publié, l'ancien reste en place."
      echo "::warning::Secret SIGNATURE_PHRASE absent : APK d'essai signé avec une clé jetable."; exit 0
    fi
    umask 077; mkdir -p "$(dirname "$STORE")"; TMP="$(mktemp -d)"
    TROUVE="$(coffre)" || erreur "Impossible de lire les versions du dépôt."
    if [ -z "$TROUVE" ]; then
      sur_main && erreur "Clé de signature absente (brouillon « $NOM ») : APK non publié, l'ancien reste en place."
      [ ! -f "$EMPREINTE" ] || erreur "Une clé existait déjà et son brouillon a disparu : ne pas en créer une autre sans décision."
      keytool -genkeypair -keystore "$TMP/neuve.p12" -storetype PKCS12 -storepass android -keypass android -alias androiddebugkey \
        -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=Lifespan" >/dev/null 2>&1
      chiffre -salt -in "$TMP/neuve.p12" -out "$TMP/$FICHIER"
      gh release create "$NOM" "$TMP/$FICHIER" --repo "$DEPOT" --draft --title "NE PAS PUBLIER NI SUPPRIMER : clé de signature de l'APK" \
        --notes "Clé chiffrée qui signe l'application Android. La publier la rendrait visible de tous. La supprimer obligerait à désinstaller l'app avant la prochaine mise à jour." >/dev/null
      echo "Clé de signature créée et rangée dans le brouillon."
      for _ in 1 2 3 4 5 6; do TROUVE="$(coffre)"; [ -n "$TROUVE" ] && break; sleep "${PAUSE:-5}"; done
    fi
    # Toujours relire la clé rangée, même juste après l'avoir créée : c'est elle qui servira aux prochaines constructions
    [ "$(printf '%s\n' "$TROUVE" | wc -l)" = 1 ] || erreur "Plusieurs versions « $NOM » : une seule est attendue."
    read -r PRIVE _ ID <<<"$TROUVE" || true
    [ "$PRIVE" = true ] || erreur "La version « $NOM » est publique : la remettre en brouillon et changer de clé."
    [ -n "${ID:-}" ] || erreur "Le brouillon « $NOM » ne contient pas la clé."
    gh api -H "Accept: application/octet-stream" "repos/$DEPOT/releases/assets/$ID" > "$TMP/relue.enc" || erreur "Clé illisible dans le brouillon."
    chiffre -d -in "$TMP/relue.enc" -out "$STORE" 2>/dev/null || erreur "SIGNATURE_PHRASE n'ouvre pas la clé de signature."
    VU="$(empreinte)" || erreur "La clé rangée est illisible."
    if [ -f "$EMPREINTE" ]; then [ "$VU" = "$(cat "$EMPREINTE")" ] || erreur "La clé ouverte n'est pas la bonne."
    else sur_main && erreur "Empreinte android-extra/signature.sha256 absente."; echo "$VU" > "$EMPREINTE"; echo "::notice::Empreinte à garder dans android-extra/signature.sha256 : $VU"; fi
    echo "Clé de signature prête : $VU" ;;
  verifier)
    [ -n "${SIGNATURE_PHRASE:-}" ] || { echo "Clé jetable : rien à vérifier."; exit 0; }
    OUTIL="${APKSIGNER:-$(ls "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)}"
    VU="$("$OUTIL" verify --print-certs "$2" | sed -n 's/.*certificate SHA-256 digest: //p' | head -1)"
    [ "$VU" = "$(cat "$EMPREINTE")" ] || erreur "APK signé avec une autre clé ($VU)."
    echo "APK signé avec la clé fixe." ;;
  *) echo "usage : signature.sh preparer | verifier <apk>"; exit 2 ;;
esac
