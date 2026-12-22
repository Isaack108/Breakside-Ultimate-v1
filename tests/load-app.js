'use strict';
// Runs the real script from breakside.html inside Node, without changing the file.
//
// The app is one closed-over function with no exports, so a line is added to an
// in-memory copy, just before startup, that lets tests reach the names inside.
// Everything else is the app's own code, including its startup sequence.
// Storage is a Map, the clock is set by the test, and the page is a stand-in
// that accepts any DOM call and does nothing, so rendering is not tested here.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const HTML = path.join(__dirname, '..', 'breakside.html');
const STARTUP = '(async function init(){';

function appScript(){
  const html = fs.readFileSync(HTML, 'utf8');
  const blocks = html.match(/^<script>$[\s\S]*?^<\/script>$/gm) || [];
  if(blocks.length !== 1) throw new Error('Expected one <script> block in breakside.html, found ' + blocks.length);
  const js = blocks[0].replace(/^<script>/, '').replace(/<\/script>$/, '');
  if(js.split(STARTUP).length !== 2) throw new Error('Could not find the startup function in breakside.html; update tests/load-app.js');
  return js.replace(STARTUP, () => '__test.reach = code => eval(code); __test.started = ' + STARTUP);
}
const script = new vm.Script(appScript(), { filename: 'breakside.html (script)' });

// Any property read gives another stand-in; any property can be set.
function fakeElement(){
  const own = { dataset: {}, children: [], style: {}, value: '', textContent: '', innerHTML: '',
    classList: { add(){}, remove(){}, toggle(){}, contains: () => false },
    querySelectorAll: () => [], getAttribute: () => null,
    getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }) };
  return new Proxy(function(){}, {
    get(_, key){
      if(typeof key === 'symbol' || key === 'then') return undefined;
      if(!(key in own)) own[key] = fakeElement();
      return own[key];
    },
    set(_, key, value){ own[key] = value; return true; },
    apply: () => fakeElement()
  });
}

function fakeStorage(map){
  return {
    get length(){ return map.size; },
    key: i => Array.from(map.keys())[i] ?? null,
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => { map.set(String(k), String(v)); },
    removeItem: k => { map.delete(k); }
  };
}

// 'YYYY-MM-DDTHH:MM' as wall-clock time in the current TZ.
const wallClock = s => new Date(s).getTime();

// Opens the app and waits for its startup to finish.
//   now      wall-clock time in `tz`, e.g. '2026-03-11T09:00'
//   tz       IANA zone; the whole process switches to it
//   storage  Map of raw localStorage entries; pass the same one to reopen the app
//   seed     { key: value } written before startup, without the husky_ prefix
async function openApp({ now, tz = 'America/New_York', storage = new Map(), seed = {} }){
  process.env.TZ = tz;
  const clock = { now: wallClock(now) };
  Object.entries(seed).forEach(([k, v]) => storage.set('husky_' + k, typeof v === 'string' ? v : JSON.stringify(v)));

  const box = {
    __test: {}, __clock: clock, URLSearchParams,
    // The app catches its own errors, logs them and carries on; here that fails the test.
    console: { log(){}, warn(){}, error: e => { throw e instanceof Error ? e : new Error(String(e)); } },
    localStorage: fakeStorage(storage),
    document: { visibilityState: 'visible', body: fakeElement(), documentElement: fakeElement(),
      getElementById: () => fakeElement(), createElement: () => fakeElement(), addEventListener(){} },
    location: { protocol: 'http:', hostname: 'localhost', hash: '', search: '', pathname: '/', href: 'http://localhost/', reload(){} },
    navigator: { onLine: true },
    history: { replaceState(){} },
    // Timers never fire on their own; tests call what a timer would call.
    setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){}, requestAnimationFrame: () => 0,
    confirm: () => true, addEventListener(){}, scrollTo(){}, innerHeight: 800
  };
  box.window = box;
  vm.createContext(box);
  vm.runInContext('Date = class extends Date { constructor(...a){ if(a.length) super(...a); else super(__clock.now); } static now(){ return __clock.now; } };', box);
  script.runInContext(box);
  await box.__test.started;

  const reach = box.__test.reach;
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const app = {
    storage,
    // call runs one of the app's functions; get and set read and write its state.
    // Results are plain copies, so later app activity cannot change them.
    call: (name, ...args) => {
      const out = reach(name)(...args);
      return out && typeof out.then === 'function' ? out.then(copy) : copy(out);
    },
    get: name => copy(reach(name)),
    set: (name, value) => { reach(name + ' = ' + JSON.stringify(value)); },
    stored: key => { const v = storage.get('husky_' + key); return v === undefined ? undefined : JSON.parse(v); },
    setClock: s => { clock.now = wallClock(s); },

    // ---- the things a player does, using the same functions the buttons call ----
    openWeek: async monday => {
      const { week, rowsByDate } = await reach('loadWeekData')(monday);
      return { ...copy(week), rowsByDate: copy(rowsByDate) };
    },
    setGame: async (date, level) => { await reach('loadDateStatus')(date); await reach('saveDateStatus')(date, { level, off: false }); },
    markOff: async date => { await reach('loadDateStatus')(date); await reach('toggleDayOff')(date); },
    addEvent: async ev => {
      reach('events').push({ id: 'ev', name: 'Regionals', type: 'Tournament', prepDays: 2, recoveryDays: 1, pointLength: null, ...ev });
      await reach('saveEvents')();
    },
    checkIn: (date, values) => reach('saveReadiness')(date, { ...reach('DEFAULT_READINESS'), ...values }),
    setLimits: next => reach('saveLimits')(next),
    // Ticks exercises off, freezing the day first as the checkbox does.
    // `pick` chooses the rows; the default is all of them.
    tick: async (date, pick = () => true) => {
      const data = await reach('loadWeekData')(reach('mondayOf')(date));
      const d = data.week.days.find(x => x.dateStr === date), rows = data.rowsByDate[date];
      await reach('freezeDay')(d, rows, 'started');
      const set = reach('checklistCache')[date];
      const picked = rows.filter(pick);
      picked.forEach(r => set.add(r.slotKey));
      await reach('saveDayChecklist')(date);
      return picked.length;
    },
    // What the once-a-minute timer and returning to the app both run. Resolves to
    // whether the app moved to a new day.
    noticeNewDay: async () => {
      const rolling = reach(`(()=>{
        const real = rollOverToNewDay;
        let p = null;
        rollOverToNewDay = () => (p = real());
        try { checkDateRollover(); } finally { rollOverToNewDay = real; }
        return p;
      })()`);
      if(rolling) await rolling;
      return !!rolling;
    },
    // Lives one day at a time, 6pm each day, ticking whatever `pick` allows.
    liveThrough: async (from, to, pick) => {
      for(let d = from; d <= to; d = app.call('addDays', d, 1)){
        app.setClock(d + 'T18:00');
        await app.noticeNewDay();
        await app.tick(d, pick);
      }
    }
  };
  return app;
}

// One line per day: what kind of day it is, the units planned on it, then prehab.
//   "Wed open: orange 4, skill 1 +ankle"
function summarize(week){
  return week.days.map(d => {
    const kind = d.status.isOff ? 'off' : d.isRest ? 'rest' : d.status.source !== 'manual' ? d.status.source : d.status.level ? 'game' + d.status.level : 'open';
    const units = ['red', 'orange', 'blue', 'skill', 'green'].filter(c => d.counts[c]).map(c => c + ' ' + d.counts[c]).join(', ');
    const prehab = d.prehab.map(k => k === 'posterior_chain_prehab' ? '+hamstring' : '+ankle').join(' ');
    return [d.day.slice(0, 3), kind + ':', units || '-', prehab].filter(Boolean).join(' ');
  });
}

// The exercise ids shown on a day, in order.
const idsOn = (week, date) => week.rowsByDate[date].map(r => r.ex.id).join(' ');

module.exports = { openApp, summarize, idsOn };
