// Only for the timer alert trial, which is never merged. Shows each alert and writes down when it came.
// See docs/plans/phase-5-alert-trial.md.
const DB = 'alert-trial', STORE = 'kept';

function store(mode, run){
  return new Promise((done, failed)=>{
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = ()=> open.result.createObjectStore(STORE);
    open.onerror = ()=> failed(open.error);
    open.onsuccess = ()=>{
      const db = open.result, work = db.transaction(STORE, mode);
      run(work.objectStore(STORE));
      work.oncomplete = ()=>{ db.close(); done(); };
      work.onabort = ()=>{ db.close(); failed(work.error); };
    };
  });
}

self.addEventListener('install', ()=> self.skipWaiting());
self.addEventListener('activate', event=> event.waitUntil(self.clients.claim()));

self.addEventListener('push', event=>{
  const cameAt = Date.now();
  let alert = {};
  try { alert = event.data.json(); } catch(e){}
  const { round = '?', run = 0, n = 0, of = 0, sentAt = 0 } = alert, key = 'alert ' + run + ' ' + n;   // `run` is new each time, so a test done twice isn't mixed
  // Shown whatever happens to the writing: an iPhone takes the permission away from a page that gets alerts and shows none.
  event.waitUntil(
    self.registration.showNotification('Rest over', { body: 'Test ' + round + ', alert ' + n + ' of ' + of, icon: 'brand/app-icon-192.png', tag: key })
      .then(()=> true, ()=> false)
      .then(shown=> store('readwrite', kept=> kept.put({ round, run, n, of, sentAt, cameAt, shown }, key)))
      .then(()=> self.clients.matchAll({ includeUncontrolled: true })).then(pages=> pages.forEach(page=> page.postMessage('came')))
  );
});

self.addEventListener('notificationclick', event=>{
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(pages=>{
    const open = pages.find(page=> page.url.includes('alert-trial'));
    return open ? open.focus() : self.clients.openWindow('alert-trial.html');
  }));
});
