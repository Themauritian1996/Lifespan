/* Lifespan — service worker : navigation réseau d'abord, fichiers statiques depuis le cache avec mise à jour en fond, films gardés d'abord. */
const CACHE = 'lifespan-v29';
const ASSETS = ['./', './index.html', './css/title.css', './js/app/title.js', './js/i18n/en-title.js', './css/widget.css', './js/i18n/en-widget.js', './js/app/view-widget.js', './assets/icon-32.png', './assets/icon-96.png', './assets/icon-192.png', './assets/film/titre-v.webp', './assets/film/titre-lifespan.webp', './assets/film/titre-h.webp', './assets/film/carnet.webp', './assets/film/repos-camp.webp', './css/styles.css', './js/cloud-config.js', './js/i18n-en.js', './js/i18n.js', './js/cloud.js', './js/sources.js', './js/model.js', './js/engine.js', './js/charts.js', './js/avatar.js', './js/app/core.js', './js/app/gamify.js', './js/app/sheets.js', './js/app/auth.js', './js/app/view-now.js', './js/app/view-sim.js', './js/app/view-time.js', './js/app/view-quests.js', './js/app/view-science.js', './js/app/main.js', './css/univers.css', './css/gamify.css', './css/wellbeing.css', './css/scene.css', './js/i18n/en-gamify.js', './js/i18n/en-univers.js', './js/i18n/en-wellbeing.js', './js/i18n/en-scene.js', './js/wellbeing.js', './js/app/univers.js', './js/app/habits.js', './js/app/wellbeing-ui.js', './js/app/scene.js', './js/hero.js', './js/app/hero-ui.js', './js/app/fx.js', './css/hero.css', './css/fx.css', './js/i18n/en-hero.js', './js/i18n/en-fx.js', './css/missions.css', './css/ai.css', './css/onboarding.css', './css/units.css', './js/i18n/en-countries.js', './js/i18n/en-units.js', './js/i18n/en-missions.js', './js/i18n/en-ai.js', './js/i18n/en-onboarding.js', './js/ai.js', './js/app/missions.js', './js/app/ai-ui.js', './js/app/onboarding.js', './css/motion.css', './js/film-plates.js', './assets/film/prairie.webp', './assets/film/portrait.webp', './js/film.js', './js/reel.js', './js/scenes.js', './js/npc-images.js', './js/app/scene-pick.js', './js/app/badge-images.js', './js/app/rewards-card.js', './js/app/sfx.js', './js/suivi.js', './js/app/view-suivi.js', './js/i18n/en-suivi.js', './css/suivi.css', './js/app/coach.js', './js/i18n/en-coach.js', './css/coach.css', './js/app/hero-live.js', './js/music-tracks.js', './js/app/musique.js', './js/i18n/en-vivant.js', './css/vivant.css', './js/anime.js', './js/anime-cast.js', './js/app/scene-anime.js', './js/app/voyage.js', './js/app/film-moments.js', './js/app/combat.js', './css/combat.css', './js/i18n/en-combat.js', './js/app/spirits.js', './js/adventure-data.js', './js/adventure.js', './js/app/adventure-ui.js', './css/camp.css', './css/today.css', './css/path.css', './css/start.css', './css/long.css', './js/i18n/en-long.js', './js/app/view-long.js', './js/app/training.js', './css/training.css', './js/i18n/en-training.js', './js/i18n/en-quest.js', './js/i18n/en-today.js', './js/i18n/en-path.js', './js/i18n/en-start.js', './js/quest.js', './js/app/quest-app.js', './js/app/start.js', './js/app/view-today.js', './js/app/view-path.js', './js/app/view-me.js', './css/fold.css', './js/app/fold.js', './css/recits.css', './css/expedition.css', './js/i18n/en-recits.js', './js/i18n/en-expedition.js', './js/app/camp.js', './js/app/chronique.js', './js/app/maitre.js', './js/app/expedition.js', './js/i18n/en-adventure.js', './js/i18n/en-adventure-ui.js', './css/adventure.css', './css/frames.css', './css/ai-goals.css', './js/app/ai-goals.js', './js/i18n/en-ai-goals.js', './js/i18n/en-anime.js', './js/i18n/en-spirits.js', './css/fonts.css', './css/voyage.css', './css/spirits.css', './fonts/zen-400.woff2', './fonts/zen-500.woff2', './fonts/zen-700.woff2', './fonts/kiwi-500.woff2', './js/app/motion.js', './css/plan.css', './css/rewards.css', './css/extras.css', './js/i18n/en-plan.js', './js/i18n/en-rewards.js', './js/i18n/en-extras.js', './js/plan.js', './js/rewards.js', './js/app/plan-ui.js', './js/app/rewards-ui.js', './js/app/health.js', './js/app/report.js', './js/app/challenge.js', './manifest.webmanifest', ];
const FILMS = 'lifespan-films-3'; // films : gardés d'une version à l'autre ; changer le numéro si un film garde son nom mais change de contenu
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FILMS).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (/googleapis\.com|firestore|identitytoolkit|securetoken/.test(req.url)) return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && /\/assets\/(film\/[\w-]+\.(mp4|webp)|son\/[\w-]+\.mp3)$/.test(req.url)) { e.respondWith(film(req)); return; }
  const isNav = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isNav) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.status === 200 && !req.headers.has('range') && url.origin === self.location.origin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
    return;
  }
  if (url.origin === self.location.origin && !req.headers.has('range')) {
    const net = fetch(req).then((res) => {
      if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => null);
    e.respondWith(caches.match(req).then((hit) => {
      if (hit) { if (e.waitUntil) e.waitUntil(net); return hit; }
      return net.then((res) => res || caches.match('./index.html'));
    }));
    return;
  }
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

// Films : la copie gardée d'abord, le réseau sinon. Une vidéo est demandée par morceaux (Range) : on les découpe dans la copie complète.
async function film(req) {
  const c = await caches.open(FILMS), range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  let hit = await c.match(req.url);
  if (!hit) {
    // Les médias ajoutés au précache historique vivent encore dans CACHE, pas dans FILMS.
    hit = await caches.match(req.url);
    if (hit) c.put(req.url, hit.clone()).catch(() => {});
  }
  if (!hit) {
    const res = await fetch(req);
    if (res.status === 200) c.put(req.url, res.clone()).catch(() => {});
    else if (res.status === 206) fetch(req.url).then((r) => (r.status === 200 ? c.put(req.url, r) : null)).catch(() => {});
    return res;
  }
  if (!range) return hit;
  const b = await hit.blob(), from = +range[1], to = range[2] ? Math.min(+range[2], b.size - 1) : b.size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + b.size } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'video/mp4', 'Content-Length': String(to - from + 1), 'Content-Range': 'bytes ' + from + '-' + to + '/' + b.size, 'Accept-Ranges': 'bytes' } });
}
