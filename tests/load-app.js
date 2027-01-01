'use strict';
// Runs the app's real modules from js/ inside Node, without changing the files.
//
// The modules only export what other modules use, so a line is added to an
// in-memory copy of each that lets tests reach every name inside it. Everything
// else is the app's own code, including its startup sequence.
// Storage is a Map, the clock is set by the test, and the page is a stand-in
// that accepts any DOM call and does nothing, so rendering is not tested here.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

if(!vm.SourceTextModule) throw new Error('Run the tests with "npm test": they need node --experimental-vm-modules');

const JS = path.join(__dirname, '..', 'js');
const ENTRY = path.join(JS, 'app.js');
// Rules that no screen uses yet, so js/app.js doesn't reach them. tests/modules.test.js checks the list.
const NOT_USED_YET = [].map(f => path.join(JS, f));
const STARTUP = '(async function init(){';

// Every module reachable from js/app.js: file path -> source with the test line added.
const sources = new Map();
// Top-level name -> the file that declares it. Names are unique across the app.
const declaredIn = new Map();

function readModule(file){
  if(sources.has(file)) return;
  let js = fs.readFileSync(file, 'utf8');
  if(file === ENTRY){
    if(js.split(STARTUP).length !== 2) throw new Error('Could not find the startup function in js/app.js; update tests/load-app.js');
    js = js.replace(STARTUP, () => '__test.started = ' + STARTUP);
  }
  for(const m of js.matchAll(/^(?:export )?(?:async )?(?:function|const|let) (\w+)/gm)){
    if(declaredIn.has(m[1])) throw new Error(m[1] + ' is declared in two modules; tests could reach the wrong one');
    declaredIn.set(m[1], file);
  }
  // First, so it is there before anything in the module runs; on the first line, so line numbers still match.
  sources.set(file, '__test.reach[' + JSON.stringify(file) + '] = code => eval(code); ' + js);
  for(const m of js.matchAll(/^(?:import|\}) .*from '(\..*?)';$/gm)) readModule(path.resolve(path.dirname(file), m[1]));
}
[ENTRY, ...NOT_USED_YET].forEach(readModule);

// Loads a fresh copy of every module into one test's context and runs them.
async function runApp(context){
  const modules = new Map();
  for(const [file, source] of sources) modules.set(file, new vm.SourceTextModule(source, { context, identifier: file }));
  for(const file of [ENTRY, ...NOT_USED_YET]){
    await modules.get(file).link((specifier, from) => modules.get(path.resolve(path.dirname(from.identifier), specifier)));
    await modules.get(file).evaluate();
  }
}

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

// Check-in answers for each kind of day, 1-5 with 5 best: how you feel and how sore you are.
const ANSWERS = {
  full: { feel: 5, freshness: 5 }, lighter: { feel: 2, freshness: 5 }, easy: { feel: 1, freshness: 5 },
  spot: { feel: 4, freshness: 3, soreWhere: 'leg' }   // one sore spot in the hip, leg or foot
};

// Opens the app and waits for its startup to finish.
//   now      wall-clock time in `tz`, e.g. '2026-03-11T09:00'
//   tz       IANA zone; the whole process switches to it
//   storage  Map of raw localStorage entries; pass the same one to reopen the app
//   seed     { key: value } written before startup, without the husky_ prefix
//   setup    true to open it as someone who hasn't been through setup. Otherwise it is done
const SETUP_DONE = { setupDone: '2026-01-01', adult: true };
function withSetupDone(storage){
  let s = {};
  try { s = JSON.parse(storage.get('husky_settings2') || '{}'); } catch(e){ return; }
  if(s && typeof s === 'object' && !Array.isArray(s) && !s.setupDone) storage.set('husky_settings2', JSON.stringify({ ...s, ...SETUP_DONE }));
}
async function openApp({ now, tz = 'America/New_York', storage = new Map(), seed = {}, setup = false }){
  process.env.TZ = tz;
  const clock = { now: wallClock(now) };
  Object.entries(seed).forEach(([k, v]) => storage.set('husky_' + k, typeof v === 'string' ? v : JSON.stringify(v)));
  if(!setup) withSetupDone(storage);

  const box = {
    __test: { reach: {} }, __clock: clock, URLSearchParams,
    // The app catches its own errors, logs them and carries on; here that fails the test.
    console: { log(){}, warn(){}, error: e => { throw e instanceof Error ? e : new Error(String(e)); } },
    localStorage: fakeStorage(storage),
    document: { visibilityState: 'visible', body: fakeElement(), documentElement: fakeElement(),
      getElementById: () => fakeElement(), createElement: () => fakeElement(), addEventListener(){}, removeEventListener(){} },
    performance: { now: () => clock.now },
    location: { protocol: 'http:', hostname: 'localhost', hash: '', search: '', pathname: '/', href: 'http://localhost/', reload(){} },
    navigator: { onLine: true },
    history: { state: null, replaceState(){}, pushState(){}, go(){} },
    // Timers never fire on their own; tests call what a timer would call.
    setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, clearInterval(){}, requestAnimationFrame: () => 0,
    confirm: () => true, addEventListener(){}, scrollTo(){}, innerHeight: 800
  };
  box.window = box;
  vm.createContext(box);
  vm.runInContext('Date = class extends Date { constructor(...a){ if(a.length) super(...a); else super(__clock.now); } static now(){ return __clock.now; } };', box);
  await runApp(box);
  await box.__test.started;

  // Runs code inside the module that declares the first name in it, or `home`.
  const reach = (code, home = code.match(/\w+/)[0]) => {
    if(!declaredIn.has(home)) throw new Error('No module declares ' + home);
    return box.__test.reach[declaredIn.get(home)](code);
  };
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
    // Any code, inside the module that declares `home`.
    run: (code, home) => copy(reach(code, home)),
    set: (name, value) => { reach(name + ' = ' + JSON.stringify(value)); },
    stored: key => { const v = storage.get('husky_' + key); return v === undefined ? undefined : JSON.parse(v); },
    setClock: s => { clock.now = wallClock(s); },

    // ---- the things a player does, using the same functions the buttons call ----
    openWeek: async monday => {
      const { week, rowsByDate } = await reach('loadWeekData')(monday);
      return { ...copy(week), rowsByDate: copy(rowsByDate) };
    },
    // `kind` is 'game' for a game; without it the day is a practice.
    setGame: async (date, level, kind) => { await reach('loadDateStatus')(date); await reach('saveDateStatus')(date, { level, ...(kind ? { kind } : {}), off: false }); },
    // Opens a day's page over Plan, without drawing it. null closes it.
    openDay: date => { reach('(on => { pages = on ? [{ name: "date", y: 0, day: todayStr, on }] : []; setDayViewDate(on || todayStr); })', 'openPage')(date); },
    // What a row's sheet lists as swaps, as ids. `offered` is every one in a week.
    swaps: (d, rows, r) => copy(reach('swapChoices')(d, r, rows)).map(x => x.ex.id),
    offered: week => week.days.flatMap(d => week.rowsByDate[d.dateStr].flatMap(r => app.swaps(d, week.rowsByDate[d.dateStr], r))),
    // The sheets of these rows, on a day that may have more. `page` is a day's list with every group's drills, and those sheets.
    sheets: (d, rows, only = rows) => only.map(r => reach('exerciseSheetHtml')(d, rows, r, { rest: true })).join(''),
    // `list` is only what is in sight, for a note that must not need a tap.
    list: (d, rows) => reach('partsListHtml')(d, rows, reach('partsOf')(d, rows)),
    page: (d, rows) => reach('partsListHtml')(d, rows, reach('partsOf')(d, rows)) + app.sheets(d, rows),
    // How much of each exercise the day asks for, a line each: "4x10m (trimmed from 6x10m)". Every screen shows it from here.
    doses: (d, rows) => rows.map(r => { const { shownVol, trimmedFrom } = reach('onDay')(d.dateStr, () => reach('rowFacts')(d, r)); return shownVol + (trimmedFrom ? ' (trimmed from ' + trimmedFrom + ')' : ''); }).join('\n'),
    // What a day's page says about the day itself, as text.
    about: (d, rows = d.rows || []) => {
      const parts = reach('partsOf')(d, rows), level = reach('dayLevel')(d, d.stored || reach('DEFAULT_READINESS')), line = reach('dayLine')(d, rows, parts);
      return [reach('dayTitle')(d, rows), line.strong, line.rest, level && [level.words].concat(level.paras).join(' '), reach('dayKeptNote')(d), reach('dayFactsHtml')(d)].filter(Boolean).join(' | ').replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ');
    },
    // The day control: a practice or a game (`kind`) at a level, or 0 for a training day.
    tapLevel: (date, level, kind) => reach('changeDay')(date, { level, kind, off: false }),
    // Swapping a day's work, as the dialog does. null clears the swap.
    swapDay: async (date, color) => {
      const d = (await reach('loadWeekData')(reach('mondayOf')(date))).week.days.find(x => x.dateStr === date), primary = ['orange', 'red', 'blue', 'skill'].find(c => d.counts[c] > 0);
      await reach('changeDay')(date, { swap: color && { originalColor: primary, originalUnits: d.counts[primary], substituteColor: color, substituteUnits: d.counts[primary] } });
    },
    markOff: async date => { await reach('loadDateStatus')(date); await reach('changeDay')(date, { off: !(reach('dateStatusCache')[date] || {}).off }); },
    addEvent: async ev => {
      reach('events').push({ id: 'ev', name: 'Regionals', type: 'Tournament', prepDays: 2, recoveryDays: 1, pointLength: null, ...ev });
      await reach('saveEvents')();
    },
    // `answers` is a kind of day from ANSWERS, or the check-in's own fields.
    checkIn: (date, answers) => reach('logCheckIn')(date, { ...reach('DEFAULT_READINESS'), ...(ANSWERS[answers] || answers) }),
    setLimits: next => reach('saveLimits')(next),
    // Ticks exercises off, as the checkbox does.
    // `pick` chooses the rows; the default is all of them.
    tick: async (date, pick = () => true) => {
      const data = await reach('loadWeekData')(reach('mondayOf')(date));
      const d = data.week.days.find(x => x.dateStr === date), rows = data.rowsByDate[date];
      const picked = rows.filter(pick);
      await reach('tickRows')(d, rows, picked, true);
      return picked.length;
    },
    // Takes ticks back.
    untick: async (date, pick) => {
      const data = await reach('loadWeekData')(reach('mondayOf')(date)), rows = data.rowsByDate[date];
      await reach('tickRows')(data.week.days.find(x => x.dateStr === date), rows, rows.filter(pick), false);
    },
    // For a test where the app is meant to hit an error, log it and carry on.
    expectErrors: () => { reach('console.error = () => {}', 'host'); },
    // The Firebase settings the app would use at an address that answers with `body`,
    // or that can't be reached (null).
    configAt: (hostname, body) => reach('(' + ((host, text) => {
      location.hostname = host;
      globalThis.fetch = async () => {
        if(text === null) throw new Error('no signal');
        return { ok: text !== '404', json: async () => JSON.parse(text) };
      };
      return loadConfig();
    }) + ')(' + JSON.stringify(hostname) + ',' + JSON.stringify(body === null || body === '404' ? body : JSON.stringify(body)) + ')', 'loadConfig').then(copy),
    // Picks a file under "Restore from file" and answers the question. Resolves to
    // the messages shown.
    restore: async (file, answer = true) => {
      const host = reach('host'), said = [];
      host.toast = m => { said.push(m); };
      host.choose = async () => answer;
      await reach('importBackup')({ text: async () => typeof file === 'string' ? file : JSON.stringify(file) });
      return said;
    },
    // What arriving data does: 'cache' is this device's offline copy, 'server' is confirmed.
    historyArrives: async loaded => { app.set('Sync.loaded', loaded); await reach('host').historyLoaded(); },
    // What the once-a-minute timer and returning to the app both run. Resolves to
    // whether the app moved to a new day.
    noticeNewDay: async () => {
      const rolling = reach(`(()=>{
        const real = rollOverToNewDay;
        let p = null;
        rollOverToNewDay = () => (p = real());
        try { checkDateRollover(); } finally { rollOverToNewDay = real; }
        return p;
      })()`, 'rollOverToNewDay');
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
    const prehab = d.prehab.map(k => ({ posterior_chain_prehab: '+hamstring', ankle_calf: '+ankle', arm_care: '+arm' })[k]).join(' ');
    return [d.day.slice(0, 3), kind + ':', units || '-', prehab].filter(Boolean).join(' ');
  });
}

// The exercise ids shown on a day, in order.
const idsOn = (week, date) => week.rowsByDate[date].map(r => r.ex.id).join(' ');

module.exports = { openApp, summarize, idsOn, NOT_USED_YET };
