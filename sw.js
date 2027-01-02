// Keeps a copy of the app on the device, so it opens with no signal.
//
// Every file below is saved as one set, named after the release. A set is used
// only when all of it arrived and matches the release, and a new one waits until
// the app is closed or the player taps the update message. So the files the app
// is running from always belong together.
//
// tools/build-site.mjs fills in the next two lines in the published copy. The
// hashes make the browser refuse a file from any other release.
const VERSION = 'dev';
const HASHES = {};

// Everything the app needs to start and run. Only these files are published.
// A new file in js/ has to be added here; tests/offline.test.js checks the list.
const FILES = [
  'breakside.html',
  'privacy.html',
  'alert-trial.html',
  'alert-trial-sw.js',
  'alert-trial-manifest.json',
  'manifest.json',
  'brand/logo.svg',
  'brand/logo-on-light.svg',
  'brand/mark.svg',
  'brand/mark-on-light.svg',
  'brand/mark-on-teal.svg',
  'brand/wordmark.svg',
  'brand/wordmark-on-light.svg',
  'brand/tab-icon-16.png',
  'brand/tab-icon-32.png',
  'brand/app-icon-180.png',
  'brand/app-icon-192.png',
  'brand/app-icon-512.png',
  'brand/app-icon-maskable-512.png',
  'css/tokens.css',
  'css/system.css',
  'fonts/instrument-sans-latin.woff2',
  'fonts/instrument-sans-latin-ext.woff2',
  'fonts/big-shoulders-latin.woff2',
  'fonts/big-shoulders-latin-ext.woff2',
  'js/app.js',
  'js/data.js',
  'js/engine/build.js',
  'js/engine/calendar.js',
  'js/engine/check-in.js',
  'js/engine/deload.js',
  'js/engine/fitness-tests.js',
  'js/engine/equipment.js',
  'js/engine/goals.js',
  'js/engine/hard-days.js',
  'js/engine/landing.js',
  'js/engine/lifting.js',
  'js/engine/limits.js',
  'js/engine/parts.js',
  'js/engine/planner.js',
  'js/engine/practice.js',
  'js/engine/progression.js',
  'js/engine/readiness.js',
  'js/engine/repeat-sprints.js',
  'js/engine/scoring.js',
  'js/engine/season.js',
  'js/engine/setup.js',
  'js/engine/speed-split.js', 'js/engine/speed.js',
  'js/engine/streak.js',
  'js/engine/taper.js',
  'js/engine/throwing.js',
  'js/engine/time-away.js',
  'js/engine/volume.js',
  'js/engine/week.js',
  'js/storage/account.js',
  'js/storage/backup.js',
  'js/storage/cloud-docs.js',
  'js/storage/host.js',
  'js/storage/local.js',
  'js/storage/state.js',
  'js/storage/sync.js',
  'js/ui/activities.js',
  'js/ui/awake.js',
  'js/ui/bank.js',
  'js/ui/change-day.js',
  'js/ui/chart.js',
  'js/ui/check-in-chart.js',
  'js/ui/day-effort.js',
  'js/ui/day-end.js',
  'js/ui/day-level.js',
  'js/ui/day-preview.js',
  'js/ui/day-state.js',
  'js/ui/day-words.js',
  'js/ui/dom.js',
  'js/ui/equipment.js',
  'js/ui/effort.js',
  'js/ui/events.js',
  'js/ui/edit-week.js',
  'js/ui/exercise-sheet.js',
  'js/ui/haptics.js',
  'js/ui/how-it-works.js',
  'js/ui/icons.js',
  'js/ui/lifting.js',
  'js/ui/limits.js',
  'js/ui/month.js',
  'js/ui/motion.js',
  'js/ui/notices.js',
  'js/ui/panels.js',
  'js/ui/parts-list.js',
  'js/ui/player-pages.js',
  'js/ui/player-sets.js',
  'js/ui/why.js',
  'js/ui/player.js',
  'js/ui/progress-pages.js',
  'js/ui/progress.js',
  'js/ui/readiness.js',
  'js/ui/rest-sound.js',
  'js/ui/rest-timer.js',
  'js/ui/season.js',
  'js/ui/setup.js',
  'js/ui/sheet.js',
  'js/ui/status-card.js',
  'js/ui/steppers.js',
  'js/ui/substitute.js',
  'js/ui/sync-card.js',
  'js/ui/tests.js',
  'js/ui/theme.js',
  'js/ui/time-away.js',
  'js/ui/today.js',
  'js/ui/training-goal.js',
  'js/ui/view.js',
  'js/ui/watch-names.js',
  'js/ui/week-words.js',
  'js/ui/week.js',
  'js/ui/weeks-on-plan.js',
  'js/ui/welcome.js',
  'js/ui/workout-rows.js',
  'js/ui/you.js',
  'js/util.js',
  'vendor/firebase/firebase-app.js',
  'vendor/firebase/firebase-auth.js',
  'vendor/firebase/firebase-firestore.js',
  'vendor/tabler/icons.js',
];

const PREFIX = 'breakside-';
const CACHE = PREFIX + VERSION;
const BASE = new URL('./', self.location.href);

async function download(file){
  // no-cache asks the server whether its copy changed, so an update only
  // transfers the files that did.
  const options = { cache: 'no-cache' };
  if(HASHES[file]) options.integrity = HASHES[file];
  const res = await fetch(new URL(file, BASE).href, options);
  if(!res.ok) throw new Error(file + ' answered ' + res.status);
  return res;
}

// Any failure here drops this version. The one already on the device stays in
// use, and the browser tries again the next time it checks.
self.addEventListener('install', event=>{
  event.waitUntil((async ()=>{
    const responses = await Promise.all(FILES.map(download));
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map((file, i)=> cache.put(new URL(file, BASE).href, responses[i])));
  })());
});

self.addEventListener('activate', event=>{
  event.waitUntil((async ()=>{
    const names = await caches.keys();
    await Promise.all(names.filter(n=> n.startsWith(PREFIX) && n !== CACHE).map(n=> caches.delete(n)));
  })());
});

// js/app.js sends this when the player taps the update message.
self.addEventListener('message', event=>{
  if(event.data === 'activate') self.skipWaiting();
});

// The saved copy comes first, so a weak signal can't hold the app up. Anything
// not in the list goes to the network as usual: other sites, and Firebase's own
// /__/ addresses, which Google sign-in needs.
self.addEventListener('fetch', event=>{
  const url = new URL(event.request.url);
  if(event.request.method !== 'GET' || url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  const file = url.pathname.slice(BASE.pathname.length) || 'breakside.html';
  if(!FILES.includes(file)) return;
  event.respondWith((async ()=>{
    const cache = await caches.open(CACHE);
    return (await cache.match(new URL(file, BASE).href)) || fetch(event.request);
  })());
});
