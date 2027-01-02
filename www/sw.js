/* Service Worker «دفترچه» — کار آفلاین کامل. فهرست فایل‌ها را scripts/gen-precache.mjs به‌روز می‌کند. */
const VERSION = 'dft-dc4a9bf4';
// PRECACHE-START
const PRECACHE = [
  "./",
  "./assets/images/bell.webp",
  "./assets/images/bg_calendar.webp",
  "./assets/images/bg_editor.webp",
  "./assets/images/bg_home.webp",
  "./assets/images/bg_menu.webp",
  "./assets/images/bg_notebooks.webp",
  "./assets/images/bg_notes.webp",
  "./assets/images/bg_settings.webp",
  "./assets/images/bin.webp",
  "./assets/images/bookmark.webp",
  "./assets/images/clock.webp",
  "./assets/images/feather.webp",
  "./assets/images/inkwell.webp",
  "./assets/images/moon.webp",
  "./assets/images/owl.webp",
  "./assets/images/scroll.webp",
  "./assets/images/spellbook.webp",
  "./css/base.css",
  "./css/components.css",
  "./css/frost.css",
  "./css/motion.css",
  "./css/screens.css",
  "./css/skin.css",
  "./css/tokens.css",
  "./fonts/Shabnam-Bold.ttf",
  "./fonts/Shabnam-Medium.ttf",
  "./fonts/Shabnam-Regular.ttf",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/icon.svg",
  "./icons/logo.png",
  "./img/wp_large.png",
  "./img/wp_medium.png",
  "./img/wp_memo.png",
  "./img/wp_rates.png",
  "./img/wp_sleep.png",
  "./img/wp_sleepfull.png",
  "./img/wp_sleepround.png",
  "./img/wp_small.png",
  "./img/wp_weather.png",
  "./img/wp_weekwx.png",
  "./index.html",
  "./js/app.js",
  "./js/core/agenda.js",
  "./js/core/db.js",
  "./js/core/holidays.js",
  "./js/core/jalali.js",
  "./js/core/native.js",
  "./js/core/prayer-calc.js",
  "./js/core/prayer.js",
  "./js/core/reminders.js",
  "./js/core/sounds.js",
  "./js/core/store.js",
  "./js/core/sync.js",
  "./js/core/update.js",
  "./js/core/util.js",
  "./js/core/weather.js",
  "./js/ui/art.js",
  "./js/ui/components.js",
  "./js/ui/icons.js",
  "./js/ui/layers.js",
  "./js/ui/pickers.js",
  "./js/views/calendar.js",
  "./js/views/editor.js",
  "./js/views/history.js",
  "./js/views/home.js",
  "./js/views/memos.js",
  "./js/views/notebooks.js",
  "./js/views/overlays.js",
  "./js/views/rates.js",
  "./js/views/reaction.js",
  "./js/views/reminders.js",
  "./js/views/sabnevis.js",
  "./js/views/settings.js",
  "./js/views/sheets.js",
  "./js/views/sleep.js",
  "./manifest.webmanifest",
  "./reaction/index.html",
  "./sabnevis/apple-touch.png",
  "./sabnevis/fonts/digi-aisa.woff",
  "./sabnevis/fonts/digi-almas.woff",
  "./sabnevis/fonts/digi-darya.woff",
  "./sabnevis/fonts/digi-delbar.woff",
  "./sabnevis/fonts/digi-farkhonde.woff",
  "./sabnevis/fonts/digi-gaf.woff",
  "./sabnevis/fonts/digi-hamishe-light.woff",
  "./sabnevis/fonts/digi-hamishe.woff",
  "./sabnevis/fonts/digi-hekayat-rough.woff",
  "./sabnevis/fonts/digi-hekayat.woff",
  "./sabnevis/fonts/digi-koodak.woff",
  "./sabnevis/fonts/digi-lalezar-circle.woff",
  "./sabnevis/fonts/digi-lalezar-grunge.woff",
  "./sabnevis/fonts/digi-lalezar.woff",
  "./sabnevis/fonts/digi-mahsa.woff",
  "./sabnevis/fonts/digi-paeez.woff",
  "./sabnevis/fonts/digi-rastin.woff",
  "./sabnevis/fonts/digi-sandal.woff",
  "./sabnevis/fonts/digi-sarvenaz.woff",
  "./sabnevis/fonts/digi-shohreh.woff",
  "./sabnevis/fonts/digi-trafic.woff",
  "./sabnevis/fonts/digi-vorojak.woff",
  "./sabnevis/icon-192.png",
  "./sabnevis/index.html",
  "./sounds/snd_beep.wav",
  "./sounds/snd_bell.wav",
  "./sounds/snd_breeze.wav",
  "./sounds/snd_drop.wav",
  "./sounds/snd_piano.wav",
  "./sounds/snd_star.wav"
];
// PRECACHE-END

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined));
      return hit || net;
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const id = e.notification.data?.noteId;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      if (list.length) {
        list[0].focus();
        if (id) list[0].postMessage({ type: 'open-note', id });
        return;
      }
      return self.clients.openWindow('./index.html');
    })
  );
});
