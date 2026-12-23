// Complète le projet Android généré par « npx cap add android » (le dossier android/ n'est pas dans le dépôt).
// Lancé par .github/workflows/android.yml juste après « cap add ». Idempotent : peut être relancé sans doublon.
// 1. Copie le code natif (widget, plugin LifespanWidget, MainActivity) et ses ressources.
// 2. Manifeste : permissions Health Connect en lecture seule (pas, sommeil, exercice), visibilité de l'app
//    Health Connect, écran de justification des permissions, récepteur du widget.
// 3. Icône peinte (res/mipmap-*, faite par tools/visuels/icones.py) et fond de démarrage.
// 4. minSdk 26, compileSdk 36, Android Gradle plugin 8.9.1 (exigés par Health Connect 1.1.0).
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function patchManifest(xml) {
  const add = (marker, before, text) => (xml.includes(marker) ? xml : xml.replace(before, text + before));
  // Assure adjustResize sur MainActivity pour que le clavier tactile réduise la WebView au lieu de masquer les boutons
  if (!/windowSoftInputMode/.test(xml)) {
    xml = xml.replace(/(<activity\b[^>]*android:name="\.MainActivity"[^>]*)(>)/, '$1\n            android:windowSoftInputMode="adjustResize"$2');
  }
  const perms = ['READ_STEPS', 'READ_SLEEP', 'READ_EXERCISE', 'READ_VO2_MAX', 'READ_RESTING_HEART_RATE', 'READ_WEIGHT', 'READ_BLOOD_PRESSURE']
    .map((p) => `<uses-permission android:name="android.permission.health.${p}" />\n    `).join('');
  xml = add('android.permission.health.READ_STEPS', '<application', perms + '<queries>\n        <package android:name="com.google.android.apps.healthdata" />\n    </queries>\n\n    ');
  // Android 13 et moins : Health Connect ouvre l'app pour expliquer l'usage des données
  xml = add('ACTION_SHOW_PERMISSIONS_RATIONALE', '</activity>',
    '    <intent-filter>\n                <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />\n            </intent-filter>\n        ');
  const extra = `    <!-- Android 14+ : justification des permissions Health Connect -->
        <activity-alias
            android:name="ViewPermissionUsageActivity"
            android:exported="true"
            android:targetActivity=".MainActivity"
            android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
            <intent-filter>
                <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
                <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
            </intent-filter>
        </activity-alias>
        <!-- Widget d'écran d'accueil (android-extra/) -->
        <receiver
            android:name=".LifespanWidgetProvider"
            android:exported="false"
            android:label="@string/lifespan_widget_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/lifespan_widget_info" />
        </receiver>
    `;
  xml = add('LifespanWidgetProvider', '</application>', extra);
  return xml;
}

export function patchStyles(xml) {
  return xml.replace(/<item name="android:background">@drawable\/splash<\/item>/,
    '<item name="android:background">@drawable/lifespan_splash</item>\n        <item name="windowSplashScreenBackground">@color/lifespan_sky</item>');
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = join(here, '..');
  const app = join(root, 'android', 'app', 'src', 'main');
  const MANIFEST = join(app, 'AndroidManifest.xml');
  if (!existsSync(MANIFEST)) { console.error('Projet Android absent : lance d’abord « npx cap add android ».'); process.exit(1); }
  cpSync(join(here, 'java'), join(app, 'java'), { recursive: true });
  cpSync(join(here, 'res'), join(app, 'res'), { recursive: true });
  // Démarrage : le ciel peint (drawable/lifespan_splash.xml) à la place des images du modèle Capacitor
  const STYLES = join(app, 'res', 'values', 'styles.xml');
  if (existsSync(STYLES)) writeFileSync(STYLES, patchStyles(readFileSync(STYLES, 'utf8')));
  for (const d of readdirSync(join(app, 'res')).filter((n) => n.startsWith('drawable'))) rmSync(join(app, 'res', d, 'splash.png'), { force: true });
  writeFileSync(MANIFEST, patchManifest(readFileSync(MANIFEST, 'utf8')));
  const VARS = join(root, 'android', 'variables.gradle');
  if (existsSync(VARS)) writeFileSync(VARS, patchVariables(readFileSync(VARS, 'utf8')));
  const BUILD = join(root, 'android', 'build.gradle');
  if (existsSync(BUILD)) writeFileSync(BUILD, patchRootBuild(readFileSync(BUILD, 'utf8')));
  console.log('android-extra : widget, Health Connect, SDK et Android Gradle plugin appliqués.');
}

// Health Connect (connect-client 1.1.0) : minSdk 26, compileSdk 36 et Android Gradle plugin 8.9.1 au moins
const atLeast = (re, min) => (v) => v.replace(re, (m, n) => (Number(n) < min ? m.replace(n, String(min)) : m));
export const patchVariables = (v) => [atLeast(/minSdkVersion\s*=\s*(\d+)/, 26), atLeast(/compileSdkVersion\s*=\s*(\d+)/, 36)].reduce((x, f) => f(x), v);
const verLt = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
export const patchRootBuild = (g) => g.replace(/(com\.android\.tools\.build:gradle:)(\d+\.\d+\.\d+)/, (m, a, v) => (verLt(v, '8.9.1') ? a + '8.9.1' : m));

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
