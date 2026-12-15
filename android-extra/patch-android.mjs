// Complète le projet Android généré par « npx cap add android » (le dossier android/ n'est pas dans le dépôt).
// Lancé par .github/workflows/android.yml juste après « cap add ». Idempotent : peut être relancé sans doublon.
// 1. Copie le code natif (widget, plugin LifespanWidget, MainActivity) et ses ressources.
// 2. Manifeste : permissions Health Connect en lecture seule (pas, sommeil, exercice), visibilité de l'app
//    Health Connect, écran de justification des permissions, récepteur du widget.
// 3. minSdk 26 (exigé par Health Connect).
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function patchManifest(xml) {
  const add = (marker, before, text) => (xml.includes(marker) ? xml : xml.replace(before, text + before));
  const perms = ['READ_STEPS', 'READ_SLEEP', 'READ_EXERCISE']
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

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = join(here, '..');
  const app = join(root, 'android', 'app', 'src', 'main');
  const MANIFEST = join(app, 'AndroidManifest.xml');
  if (!existsSync(MANIFEST)) { console.error('Projet Android absent : lance d’abord « npx cap add android ».'); process.exit(1); }
  cpSync(join(here, 'java'), join(app, 'java'), { recursive: true });
  cpSync(join(here, 'res'), join(app, 'res'), { recursive: true });
  writeFileSync(MANIFEST, patchManifest(readFileSync(MANIFEST, 'utf8')));
  const VARS = join(root, 'android', 'variables.gradle');
  if (existsSync(VARS)) writeFileSync(VARS, patchVariables(readFileSync(VARS, 'utf8')));
  console.log('android-extra : widget, Health Connect et minSdk appliqués.');
}

export const patchVariables = (v) => v.replace(/minSdkVersion\s*=\s*(\d+)/, (m, n) => (Number(n) < 26 ? 'minSdkVersion = 26' : m));

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
