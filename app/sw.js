/* Lifespan — service worker : réseau d'abord (toujours la dernière version), cache en secours hors ligne. */
const CACHE = 'lifespan-v15';
const ASSETS = ['./', './index.html', './css/styles.css', './js/cloud-config.js', './js/i18n-en.js', './js/i18n.js', './js/cloud.js', './js/sources.js', './js/model.js', './js/engine.js', './js/charts.js', './js/avatar.js', './js/app/core.js', './js/app/gamify.js', './js/app/sheets.js', './js/app/auth.js', './js/app/view-now.js', './js/app/view-sim.js', './js/app/view-time.js', './js/app/view-quests.js', './js/app/view-science.js', './js/app/main.js', './css/univers.css', './css/gamify.css', './css/wellbeing.css', './css/scene.css', './js/i18n/en-gamify.js', './js/i18n/en-univers.js', './js/i18n/en-wellbeing.js', './js/i18n/en-scene.js', './js/wellbeing.js', './js/app/univers.js', './js/app/habits.js', './js/app/wellbeing-ui.js', './js/app/scene.js', './js/hero.js', './js/app/hero-ui.js', './js/app/fx.js', './css/hero.css', './css/fx.css', './js/i18n/en-hero.js', './js/i18n/en-fx.js', './css/missions.css', './css/ai.css', './css/onboarding.css', './css/units.css', './js/i18n/en-countries.js', './js/i18n/en-units.js', './js/i18n/en-missions.js', './js/i18n/en-ai.js', './js/i18n/en-onboarding.js', './js/ai.js', './js/app/missions.js', './js/app/ai-ui.js', './js/app/onboarding.js', './css/motion.css', './js/film-plates.js', './assets/film/prairie.webp', './assets/film/portrait.webp', './js/film.js', './js/anime.js', './js/anime-cast.js', './js/app/scene-anime.js', './js/app/voyage.js', './js/app/film-moments.js', './js/app/combat.js', './css/combat.css', './js/i18n/en-combat.js', './js/app/spirits.js', './js/adventure-data.js', './js/adventure.js', './js/app/adventure-ui.js', './css/camp.css', './css/fold.css', './js/app/fold.js', './css/recits.css', './css/expedition.css', './css/refuge.css', './js/i18n/en-recits.js', './js/i18n/en-expedition.js', './js/i18n/en-refuge.js', './js/app/camp.js', './js/app/chronique.js', './js/app/maitre.js', './js/app/expedition.js', './js/app/saisons.js', './js/app/refuge.js', './js/i18n/en-adventure.js', './js/i18n/en-adventure-ui.js', './css/adventure.css', './css/frames.css', './css/ai-goals.css', './js/app/ai-goals.js', './js/i18n/en-ai-goals.js', './js/i18n/en-anime.js', './js/i18n/en-spirits.js', './css/fonts.css', './css/voyage.css', './css/spirits.css', './fonts/zen-400.woff2', './fonts/zen-500.woff2', './fonts/zen-700.woff2', './fonts/kiwi-500.woff2', './js/app/motion.js', './css/plan.css', './css/rewards.css', './css/extras.css', './js/i18n/en-plan.js', './js/i18n/en-rewards.js', './js/i18n/en-extras.js', './js/plan.js', './js/rewards.js', './js/app/plan-ui.js', './js/app/rewards-ui.js', './js/app/health.js', './js/app/report.js', './js/app/challenge.js', './manifest.webmanifest', './assets/icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (/googleapis\.com|firestore|identitytoolkit|securetoken/.test(req.url)) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.status === 200 && !req.headers.has('range') && (req.url.startsWith(self.location.origin) || req.url.includes('fonts.g'))) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./#quests');
  }));
});
