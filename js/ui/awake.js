// Keeps the phone's screen on while someone needs it: the rest timer until it ends, and the player while an
// exercise is showing. Browsers allow it over HTTPS and in the installed app, on an iPhone from iOS 18.4.
const wantedBy = new Set();
let wakeLock = null, asking = false;
const wanted = () => wantedBy.size > 0 && !!navigator.wakeLock && document.visibilityState === 'visible';

// Someone may want it, or let go, while the phone is answering, so it looks until the two agree.
async function settleLock(){
  if(asking) return;
  asking = true;
  try {
    while(wanted() !== !!wakeLock){
      if(wakeLock){ const lock = wakeLock; wakeLock = null; await lock.release(); continue; }
      const lock = await navigator.wakeLock.request('screen');
      wakeLock = lock;
      lock.addEventListener('release', ()=>{ if(wakeLock === lock) wakeLock = null; });
    }
  } catch(e){ wakeLock = null; }   // a low battery can refuse it
  asking = false;
}
export function keepAwake(who, on){
  if(on === wantedBy.has(who)) return;
  if(on) wantedBy.add(who); else wantedBy.delete(who);
  settleLock();
}
// The phone drops the lock whenever the page is hidden. It is taken back on return.
document.addEventListener('visibilitychange', settleLock);
