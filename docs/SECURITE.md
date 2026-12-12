# Lifespan — Audit de sécurité (comptes, chiffrement, règles Firebase)

Date : 2026-12-12 · Périmètre : `app/js/cloud.js`, `app/js/cloud-config.js`, `firestore.rules`, `firebase.json`,
coffre local de `app/js/app.js` (lu seulement, **pas modifié**). Données de santé : traitées comme sensibles.

Les numéros de ligne « avant » renvoient à la version auditée (commit `80909d7`).

## 1. Résumé

| Gravité | Trouvées | Corrigées | Restantes |
|---|---|---|---|
| Élevée | 4 (dont 1 dans le coffre local) | 3 | 1 (coffre local) |
| Moyenne | 6 (dont 2 dans le coffre local) | 4 | 2 (coffre local) |
| Faible / info | 15 | 7 | 8 (recommandations) |

Ce qui était déjà bien : AES-GCM 256 bits, IV aléatoire de 96 bits **nouveau à chaque chiffrement**
(pas de réutilisation), sel aléatoire de 16 octets par enveloppe, clé de données aléatoire enveloppée par
le mot de passe et par un code de récupération, aucun `console.*` dans `cloud.js`, aucune donnée en clair
envoyée au serveur, refus par défaut dans les règles Firestore.

## 2. Comptes et chiffrement — `app/js/cloud.js`

| # | Gravité | Où (avant) | Problème | État |
|---|---|---|---|---|
| C1 | Élevée | cloud.js:141, 172, 185, 240 | La **clé de données brute** (base64) était enregistrée en clair dans `localStorage` (`lifespan.session`, champ `dek`), à côté du cache chiffré. Quiconque lit le `localStorage` (script injecté, accès à l'appareil, copie du profil navigateur) déchiffre toutes les données. | **Corrigé** : la clé est gardée **non exportable** dans IndexedDB (`lifespan-keys`), jamais dans `localStorage`. Les anciennes sessions sont migrées au premier lancement (clé importée puis effacée de `localStorage`). Sans IndexedDB, le mot de passe est simplement redemandé. |
| C2 | Élevée | cloud.js:155, 181 | Le **mot de passe** était gardé dans l'objet de session `S._pw`, qui est réécrit dans `localStorage` à chaque `saveSession()` (renouvellement de jeton, `setKeep`…). Mot de passe en clair possible sur le disque. | **Corrigé** : gardé en mémoire seulement le temps de `initEmpty`, jamais sérialisé ; toute ancienne session contenant `_pw` est nettoyée au lancement. |
| C3 | Moyenne | cloud.js:158, 162, 241 | Mot de passe et document en attente stockés sur l'objet **public** `Cloud._pend` (lisible par tout script de la page) et jamais effacés à la déconnexion. | **Corrigé** : variable privée, effacée à la déconnexion et à chaque nouvelle connexion. |
| C4 | Moyenne | cloud.js:25 | PBKDF2-SHA-256 à **310 000** itérations, sous la recommandation actuelle de l'OWASP (600 000). | **Corrigé pour les nouvelles enveloppes** : format versionné `p2.<itérations>.<sel>` dans les champs `salt` / `rsalt` (600 000 à l'écriture, bornes 100 000 – 5 000 000 à la lecture). L'ancien format (sel seul = 310 000) reste lu. Les enveloppes existantes passent au nouveau format au prochain changement de mot de passe ou à la prochaine récupération ; le document est marqué `v: 2` à la création. |
| C5 | Moyenne | cloud.js:226-233 | Changement de mot de passe : si l'envoi de la nouvelle enveloppe échouait **après** le changement côté Firebase, les données ne s'ouvraient plus qu'avec le code de récupération, sans explication ; erreur brute si l'enveloppe ne correspondait pas. | **Corrigé en partie** : enveloppe préparée avant le changement, 4 essais avec attente progressive, messages clairs (`WRAP_MISMATCH`, `REWRAP_FAILED`). Risque résiduel : coupure réseau prolongée exactement à ce moment (le code de récupération reste alors nécessaire). |
| C6 | Moyenne | cloud.js:135-148 | Inscription : si l'écriture du coffre échouait après la création du compte, le compte restait « vide » ; à la reconnexion, un coffre vide était créé (et `app.js` efface les données locales, voir L3). | **Corrigé** : le compte tout juste créé est supprimé, on peut recommencer proprement. |
| C7 | Faible | cloud.js:61 | Aucune limite de temps sur les requêtes : attente infinie sur un réseau mort. | **Corrigé** : 20 s, puis erreur « Pas de connexion internet ». |
| C8 | Faible | cloud.js:112-127, 224, 243 | Envois simultanés possibles (minuterie, `flush`, retour en ligne) : une ancienne version pouvait arriver après la nouvelle et l'écraser. Idem pour le cache local. | **Corrigé** : envois et écritures du cache mis en file, l'un après l'autre. |
| C9 | Faible | cloud.js:59-69, 80-87 | Jeton refusé par Firestore (401) jamais renouvelé ; `INVALID_REFRESH_TOKEN`, `USER_NOT_FOUND`… affichés bruts. | **Corrigé** : renouvellement automatique une fois, messages lisibles. |
| C10 | Faible | cloud.js:122-125 | Hors ligne : aucun nouvel essai sauf l'événement `online` (peu fiable sur mobile). | **Corrigé** : nouvel essai après 30 s en cas d'erreur réseau. |
| C11 | Faible | cloud.js:29-31 | Clé de données en mémoire **exportable**. | **Corrigé** : non exportable ; octets bruts effacés (`fill(0)`) dès que possible. |
| C12 | Faible | cloud.js:33-37 | Code de récupération : léger biais (`octet % 31`). | **Corrigé** : tirage par rejet, uniforme (≈ 79 bits). |
| C13 | Faible | cloud.js:220, 241 | Le cache chiffré pouvait être réécrit juste après la déconnexion. | **Corrigé**. |
| C14 | Info | cloud.js:27-28 | AES-GCM sans données associées (AAD) : un serveur malveillant pourrait remettre une **ancienne version** des données (retour en arrière) ou échanger des blocs. Il ne peut rien lire. | **Non corrigé** : changer le format des données (`iv`/`ct`) les rendrait illisibles par les appareils pas encore à jour (APK Android déjà installés). À prévoir dans une v3, avec lecture de l'ancien format. |
| C15 | Info | cloud.js:73-79 | Jetons Firebase (dont le jeton de renouvellement) dans `localStorage`, comme le fait le SDK Firebase. Un script injecté peut agir sur le compte et, si « rester connecté·e » est coché, déchiffrer **dans la page** (la clé reste non exportable). | Non corrigeable sans serveur. Protection principale : une CSP (voir L7). |

Aucun secret n'est journalisé : `cloud.js` n'a aucun `console.*` ; les messages d'erreur ne contiennent ni mot de passe, ni clé, ni donnée.

## 3. Configuration — `app/js/cloud-config.js`, `firebase.json`

- `cloud-config.js` ne contient que `apiKey` et `projectId`, **publics par nature** (identifiants du projet, pas des secrets). Rien d'autre de secret.
- `firebase.json` est cohérent : il ne déploie que `firestore.rules`. `.firebaserc` est ignoré par Git.
- À faire dans la console Google Cloud / Firebase (pas dans le code) :
  1. Restreindre la clé API : référents HTTP (domaine GitHub Pages, `https://localhost` et `capacitor://localhost` pour l'app) et API autorisées limitées à Identity Toolkit, Token Service et Cloud Firestore.
  2. Activer la **protection contre l'énumération des e-mails** (Authentication → Paramètres).
  3. Optionnel : App Check, alerte de budget.

## 4. Règles Firestore — `firestore.rules`

| # | Gravité | Où (avant) | Problème | État |
|---|---|---|---|---|
| R1 | Élevée | firestore.rules:8 | `request.resource.size()` **n'existe pas** dans le langage des règles (une ressource n'a pas de `size()`). Une erreur d'évaluation vaut refus : si ces règles sont déployées telles quelles, **toutes les écritures sont refusées** ; aucune limite de taille réelle n'était appliquée. | **Corrigé** : taille vérifiée champ par champ (`ct` ≤ 900 000 caractères, autres champs ≤ 256). |
| R2 | Moyenne | firestore.rules:7 | Aucun contrôle de type ni de présence des champs : un document partiel ou mal formé pouvait être écrit. | **Corrigé** : champs autorisés (`hasOnly`) **et** obligatoires (`hasAll`), types (`v` et `updated` entiers, autres chaînes), `v` entre 1 et 9. |
| R3 | Faible | firestore.rules:6 | `read` autorisait aussi `list` (requêtes sur la collection). | **Corrigé** : seul `get` est permis ; `list` refusé. |

Toujours vrai : seul l'utilisateur `request.auth.uid == uid` lit/écrit `users/{uid}` ; tout autre chemin (y compris les sous-collections) est refusé par défaut.

> Les règles **n'ont pas été déployées** (pas de `firebase deploy`). Le déploiement est une décision de la personne responsable, après un essai dans l'émulateur ou le « Rules Playground ».

## 5. Coffre local — `app/js/app.js` (lu seulement, à corriger plus tard)

| # | Gravité | Où | Problème | Recommandation |
|---|---|---|---|---|
| L1 | Élevée | app.js:1558 | Code du coffre : **4 caractères minimum**. Un code à 4 chiffres = 10 000 essais ; avec 310 000 itérations, quelques minutes hors ligne sur un ordinateur à partir d'une copie du `localStorage`. | 8 caractères minimum (ou phrase de passe) et indicateur de force ; au minimum un avertissement clair. |
| L2 | Moyenne | app.js:80, 113 ; 1608-1609 | Coffre et sauvegardes exportées à 310 000 itérations ; les sauvegardes n'ont pas de numéro de format pour le KDF. | Même format versionné que `cloud.js` (`p2.<itérations>.<sel>`) : lire l'ancien, écrire le nouveau. Le coffre a déjà `v: 1`. |
| L3 | Moyenne | app.js:1811 (et 1789) | Se connecter à un compte existant **efface les données locales** (`KEY`, `VKEY`) sans fusion ni proposition d'export : perte de données possible. | Proposer d'exporter ou de fusionner avant d'effacer. |
| L4 | Faible | app.js:1605-1611 | Sauvegarde exportée **non chiffrée par défaut** (mot de passe facultatif, sans minimum) : fichier de santé lisible. | Mot de passe proposé par défaut, minimum de longueur. |
| L5 | Faible | app.js:121, 1566 | Clé du coffre gardée en mémoire tant que la page est ouverte ; pas de verrouillage automatique après inactivité. | Verrouillage après X minutes en arrière-plan. |
| L6 | Faible | app.js:126 | Désactiver le code réécrit tout en clair (comportement voulu). | Demander le code actuel avant de désactiver. |
| L7 | Info | app/index.html | Pas de **Content-Security-Policy** : principal rempart contre l'injection de script (qui peut lire `localStorage` et utiliser les clés en mémoire). | Ajouter une CSP (`script-src 'self'`, `connect-src` limité aux domaines Google utilisés). |
| L8 | Info | MASTER.md §2.5 | « Aucune donnée ne quitte l'appareil » n'est plus exact depuis les comptes (données **chiffrées** envoyées). | Mettre §2.5 à jour (hors de mon périmètre). |

Bien fait dans le coffre : AES-GCM 256, IV aléatoire à chaque enregistrement, sel aléatoire de 16 octets, code jamais stocké.

## 6. Compatibilité avec les données existantes

- Les données (`iv` / `ct`, document Firestore et cache local) gardent **exactement le même format**.
- Les enveloppes au nouveau format (`p2.…`) ne sont **pas lues par les anciennes versions** de l'app. Elles ne sont écrites qu'à l'inscription, au changement de mot de passe et à la récupération. Un appareil resté sur une ancienne version (APK Android déjà installé) demanderait alors le code de récupération sans réussir ; aucune donnée n'est perdue ni écrasée, il suffit de mettre l'app à jour. **Reconstruire l'APK** avec cette version.

## 7. Vérifications faites

- `node --check app/js/cloud.js` : OK.
- `node tests/cloud-crypto.test.mjs` : 12 tests OK (faux serveur Auth + Firestore en mémoire) : inscription au nouveau format, rien en clair envoyé ni stocké, aller-retour chiffrement/déchiffrement, IV jamais réutilisé, changement de mot de passe, **lecture d'un document à l'ancien format (310 000)**, récupération par code avec ancien sel, migration d'une ancienne session (clé brute dans `localStorage`), erreur réseau, annulation d'une inscription ratée, « rester connecté·e ».
- Le même test avec un IndexedDB simulé (`fake-indexeddb`, hors du dépôt) : 12 tests OK.
- `npm run build` et `npm test` : code 0.

## 8. Non vérifié

- Comportement dans un vrai navigateur et dans l'APK Android (IndexedDB réel, `AbortController`, `cache: 'no-store'`).
- Règles Firestore non testées dans l'émulateur ni déployées ; la remarque R1 repose sur la documentation des règles.
- Aucun essai contre le vrai projet Firebase.

## 9. Relecture

Travail commencé par Antigravity (quota atteint en cours de route), relu et terminé par Claude (Opus) :
API publique de `LS.Cloud` inchangée pour `app.js` (vérifié par recherche des appels), anciens documents
(`v: 1`, `updated` entier) compatibles avec les nouvelles règles, mises à jour partielles (`salt`/`wiv`/`wct`)
validées sur le document fusionné. Tests relancés : `node --check`, `node tests/cloud-crypto.test.mjs` (12 OK),
`npm test`, `npm run build` : code 0.
