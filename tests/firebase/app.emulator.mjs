// The real app in Chromium, with real Firestore and sign-in from the emulators.
// Each device is its own browser profile. Run with "npm run test:firebase".
//
// "Today" is a chosen date: the page's clock is shifted, and keeps running.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOCS = 'http://127.0.0.1:8085/v1/projects/demo-breakside/databases/(default)/documents';
const RULES = 'http://127.0.0.1:8085/emulator/v1/projects/demo-breakside:securityRules';
const MON = '2026-03-02', TUE = '2026-03-03', WED = '2026-03-04', NEXT_MON = '2026-03-09', LATER = '2026-03-16';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
let site, server, browser, players = 0;

// Playwright limits most waits, but not these. Without a limit, one that hangs stops the
// whole run until GitHub cancels it, and nothing says which step it was.
function limited(what, work, ms = 30000){
  let timer;
  const late = new Promise((_, failed) => { timer = setTimeout(() => failed(new Error('Hung while ' + what)), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

before(async () => {
  // The published site, service worker included, so "no signal" is the real thing.
  site = fs.mkdtempSync(path.join(os.tmpdir(), 'breakside-site-'));
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build-site.mjs'), site]);
  server = http.createServer((req, res) => {
    const file = path.join(site, path.normalize(new URL(req.url, 'http://x').pathname));
    if(!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()){ res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  await setRules(fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8'));
  browser = await chromium.launch();
});
after(async () => {
  if(browser) await limited('closing the browser', browser.close());
  server?.close();
  if(site) fs.rmSync(site, { recursive: true, force: true });
});

async function setRules(content){
  const res = await fetch(RULES, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }) });
  assert.ok(res.ok, await res.text());
}

// ---------- players, devices and the cloud ----------
const newPlayer = () => 'player' + (++players) + '-' + process.pid;

// A part of Today that is one exercise, so that a tap is one tick.
const PART = '#day-parts .stop:not(:has(.drill)) [data-role="part-tick"]';
// `setup` true is a device whose player hasn't been through setup. On the others it is done.
async function newDevice(t, { offlineCopy = false, setup = false } = {}){
  const context = await browser.newContext({ timezoneId: 'America/New_York', locale: 'en-US' });
  if(!setup) await context.addInitScript(() => {
    if(!localStorage.length) localStorage.setItem('husky_settings2', JSON.stringify({ adult: true, setupDone: '2026-01-01' }));
  });
  t.after(() => limited('closing the device', context.close()));
  // The emulator's account chooser works without its styling, which comes from other sites.
  await context.route(/^https:\/\/(unpkg|fonts\.googleapis)\.com\//, r => r.fulfill({ body: '', contentType: r.request().resourceType() === 'script' ? 'text/javascript' : 'text/css' }));
  return {
    context,
    // Opens the app on a date, replacing the page that was open.
    async open(date, { wait = true } = {}){
      if(this.page) await limited('closing the page', this.page.close());
      this.page = await context.newPage();
      this.page.on('dialog', d => d.accept());
      await this.setClock(this.page, date);
      await this.page.goto('http://localhost:' + server.address().port + '/breakside.html?emulators=1' + (offlineCopy ? '&sw=1' : ''));
      if(wait) await this.drawn();
      if(offlineCopy) await this.page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
      return this;
    },
    setClock(page, date){
      return page.addInitScript(noon => {
        const shift = new Date(noon).getTime() - Date.now(), Real = Date;
        window.Date = class extends Real {
          constructor(...a){ if(a.length) super(...a); else super(Real.now() + shift); }
          static now(){ return Real.now() + shift; }
        };
      }, date + 'T12:00');
    },
    // A rest day has a name but no parts.
    drawn(){ return this.page.waitForSelector('.day-title'); },
    // Once its data is deleted, a device starts with setup, like a new one.
    async pastSetup(){
      await this.page.waitForSelector('#setup-start-now, .day-title');
      if(await this.page.isVisible('#setup-start-now')) await this.page.evaluate(async () => {
        const s = await import('/js/storage/state.js');
        Object.assign(s.settings, { adult: true, setupDone: '2026-01-01' });
        await s.saveSettings();
        await (await import('/js/storage/host.js')).host.reloadAll();
      });
      await this.drawn();
    },
    async signIn(player){
      await limited('signing in', this.page.evaluate(async who => {
        const { Sync, syncInit } = await import('/js/storage/sync.js');
        await syncInit();
        const A = Sync.fb.auth;
        await A.signInWithCredential(Sync.auth, A.GoogleAuthProvider.credential(JSON.stringify({ sub: who, email: who + '@example.com', email_verified: true })));
      }, player));
      this.uid = await this.page.evaluate(async () => (await import('/js/storage/sync.js')).Sync.user?.uid);
      return this;
    },
    label(text, timeout = 20000){
      return this.page.waitForFunction(want => document.querySelector('#sync-button').textContent.includes(want), text, { timeout });
    },
    labelNow(){ return this.page.textContent('#sync-button'); },
    // The icon in the header, which a page covers.
    async openSync(){ if(!await this.page.isVisible('#sync-card')) await this.page.click('#sync-button'); },
    // Ticks the nth one on Today, the way a player does.
    async tick(n = 0){
      const box = this.page.locator(PART).nth(n);
      await box.click();
      await this.page.waitForFunction(([part, i]) => document.querySelectorAll(part)[i].getAttribute('aria-checked') === 'true', [PART, n]);
    },
    ticked(){ return this.page.locator(PART + '[aria-checked="true"]').count(); },
    logLift(date, w){
      return this.page.evaluate(async ([d, weight]) => {
        const s = await import('/js/storage/state.js');
        s.overloadLog[d] = { 'Monday:orange:hinge:0': { exId: 'o1', w: weight, reps: 5, rpe: 8 } };
        await s.saveOverload();
      }, [date, w]);
    },
    // This device's saved copy of one key, parsed.
    stored(key){ return this.page.evaluate(k => JSON.parse(localStorage.getItem('husky_' + k)), key); },
    outbox(){ return this.page.evaluate(() => JSON.parse(localStorage.getItem('husky__outbox') || '[]')); },
    evaluate(fn, arg){ return this.page.evaluate(fn, arg); },
    offline(on){ return context.setOffline(on); }
  };
}

// What is really in Firestore: { doc: { entry: parsed value } }.
async function cloudOf(uid){
  const res = await fetch(DOCS + '/users/' + uid + '/data?pageSize=300', { headers: { Authorization: 'Bearer owner' } });
  const out = {};
  for(const d of (await res.json()).documents || []){
    const e = d.fields.e?.mapValue.fields || {};
    out[d.name.split('/').pop()] = Object.fromEntries(Object.entries(e).map(([k, v]) => [k, k === 'progressionStart' ? v.stringValue : JSON.parse(v.stringValue)]));
  }
  return out;
}
async function until(what, check, ms = 15000){
  const end = Date.now() + ms;
  for(;;){
    const v = await check();
    if(v) return v;
    if(Date.now() > end) assert.fail('Timed out waiting for ' + what);
    await new Promise(r => setTimeout(r, 100));
  }
}
const allDone = (cloud, date) => cloud.compliance?.[date]?.status === 'complete';

// ---------- tests ----------
test('training logged with no signal is kept, uploads later and reaches a second device', async t => {
  const player = newPlayer();
  const phone = await newDevice(t, { offlineCopy: true });
  await phone.open(MON);
  await phone.signIn(player);
  await phone.label('Synced');
  await phone.offline(true);
  await phone.label('Offline');
  await phone.tick(0);
  // Closed and reopened, still with no signal.
  await phone.open(MON);
  assert.equal(await phone.ticked(), 1);
  await phone.tick(1);
  assert.match(await phone.labelNow(), /Offline/);
  assert.equal((await cloudOf(phone.uid))['days-2026-03']?.['check:' + MON], undefined);
  await phone.offline(false);
  await phone.label('Synced');
  const saved = (await cloudOf(phone.uid))['days-2026-03'];
  assert.equal(saved['check:' + MON].length, 2);
  assert.ok(saved['plan:' + MON]);

  const laptop = await newDevice(t);
  await laptop.open(MON);
  await laptop.signIn(player);
  await laptop.label('Synced');
  assert.equal(await laptop.ticked(), 2);
  // And changes keep flowing, both ways, while both are open.
  await laptop.tick(2);
  await until('the phone to show it', async () => await phone.ticked() === 3);
});

test('Firestore\'s own offline cache is on', async t => {
  const phone = await newDevice(t, { offlineCopy: true });
  await phone.open(MON);
  await phone.signIn(newPlayer());
  await phone.tick(0);
  await phone.label('Synced');
  await phone.offline(true);
  await phone.open(MON);
  const cached = await until('the offline copy', () => phone.evaluate(async () => {
    const { Sync } = await import('/js/storage/sync.js');
    if(!Sync.user) return null;
    const F = Sync.fb.fs;
    const snap = await F.getDocsFromCache(F.collection(Sync.db, 'users', Sync.user.uid, 'data'));
    return snap.docs.map(d => d.id);
  }));
  assert.ok(cached.includes('days-2026-03') && cached.includes('settings2'), cached.join());
});

// Another device trains for a week while this one is unused.
async function staleDevice(t, options){
  const player = newPlayer();
  const old = await newDevice(t, options);
  await old.open(MON);
  await old.signIn(player);
  await old.tick(0);
  await old.label('Synced');
  await old.page.close();
  old.page = null;

  const main = await newDevice(t);
  await main.open(NEXT_MON);
  await main.signIn(player);
  await main.label('Synced');
  await main.page.click('#status-change'); await main.page.click('#day-all');
  await main.logLift(NEXT_MON, 225);
  await main.label('Synced');
  await main.open('2026-03-10');
  await until('Monday to be scored', async () => allDone(await cloudOf(main.uid), NEXT_MON));
  await main.label('Synced');
  await main.page.close();
  main.page = null;
  return { old, uid: main.uid, before: await cloudOf(main.uid) };
}
function assertHistoryKept(before, now){
  assert.deepEqual(now.compliance[NEXT_MON], before.compliance[NEXT_MON]);
  assert.deepEqual(now.overload, before.overload);
  for(const k of ['check:', 'plan:']) assert.deepEqual(now['days-2026-03'][k + NEXT_MON], before['days-2026-03'][k + NEXT_MON]);
  for(const [d, c] of Object.entries(before.compliance)) assert.deepEqual(now.compliance[d], c, d);
}

test('a device unused for two weeks does not overwrite newer history when it opens', async t => {
  const { old, uid, before: was } = await staleDevice(t);
  await old.open(LATER);
  await old.label('Synced');
  await until('the days nobody opened the app to be scored', async () => (await cloudOf(uid)).compliance['2026-03-12']);
  assertHistoryKept(was, await cloudOf(uid));
  assert.equal((await old.stored('compliance'))[NEXT_MON].status, 'complete');
});

test('nor when it first opens with no signal, is used, and connects later', async t => {
  const { old, uid, before: was } = await staleDevice(t, { offlineCopy: true });
  await old.offline(true);
  await old.open(LATER);
  // The offline copy has loaded, so its days are scored on screen, but only there.
  await until('the offline copy', () => old.evaluate(async () => (await import('/js/storage/sync.js')).historyMode() === 'preview'));
  assert.equal(await old.evaluate(async d => (await import('/js/storage/state.js')).compliance[d]?.status, NEXT_MON), 'missed');
  await old.tick(0);
  await old.logLift(LATER, 230);
  assert.deepEqual((await old.outbox()).filter(id => id.startsWith('compliance/')), []);
  assert.deepEqual((await old.outbox()).filter(id => id.includes('/plan:')), ['days-2026-03/plan:' + LATER]);
  await old.offline(false);
  await old.label('Synced');
  const now = await until('its own training to upload', async () => { const c = await cloudOf(uid); return c.overload[LATER] && c; });
  assert.deepEqual(now.overload[NEXT_MON], was.overload[NEXT_MON]);
  assert.deepEqual(now['days-2026-03']['check:' + LATER].length, 1);
  assertHistoryKept({ ...was, overload: now.overload }, now);
});

test('no past day is scored while the history is still loading', async t => {
  const { old, uid, before: was } = await staleDevice(t);
  // Connected, but nothing comes back from Firestore, and the cached copy is held too.
  let release;
  const held = new Promise(r => { release = r; });
  await old.context.route('http://127.0.0.1:9099/**', async route => { await held; await route.continue(); });
  await old.open(LATER);
  // Sign-in is hanging, as on a weak signal, and today's workout still works.
  await old.tick(0);
  assert.equal(await old.evaluate(async () => (await import('/js/storage/sync.js')).historyMode()), 'wait');
  const stored = await old.evaluate(() => Object.keys(localStorage));
  assert.deepEqual(stored.filter(k => k.startsWith('husky_plan:')).sort(), ['husky_plan:' + MON, 'husky_plan:' + LATER].sort());
  assert.equal(stored.includes('husky_compliance'), false);
  assert.match(await old.labelNow(), /Connecting/);
  release();
  await old.label('Synced');
  await until('the scores', async () => (await cloudOf(uid)).compliance['2026-03-12']);
  const now = await cloudOf(uid);
  assertHistoryKept(was, now);
  assert.equal(now['days-2026-03']['check:' + LATER].length, 1);
});

test('the label goes back to Synced after reconnecting with nothing to upload', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.signIn(newPlayer());
  await phone.label('Synced');
  for(const pause of [0, 3000]){   // a blip, and long enough for Firestore to notice
    await phone.offline(true);
    await phone.label('Offline');
    await new Promise(r => setTimeout(r, pause));
    assert.deepEqual(await phone.outbox(), []);
    await phone.offline(false);
    await phone.label('Synced');
  }
});

test('two devices that log different days with no signal both keep their work', async t => {
  const player = newPlayer();
  const a = await newDevice(t), b = await newDevice(t);
  await a.open(WED); await a.signIn(player); await a.label('Synced');
  await b.open(WED); await b.signIn(player); await b.label('Synced');
  await a.offline(true); await b.offline(true);
  await a.logLift(MON, 200);
  await b.logLift(TUE, 210);
  await a.offline(false); await a.label('Synced');
  await b.offline(false); await b.label('Synced');
  const { overload } = await cloudOf(a.uid);
  assert.deepEqual(Object.values(overload).map(d => Object.values(d)[0].w).sort(), [200, 210]);
  await until('both to have both', async () => Object.keys(await a.stored('overload')).length === 2 && Object.keys(await b.stored('overload')).length === 2);
});

test('if the server refuses a save, it stays on the device and uploads once it can', async t => {
  const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  t.after(() => setRules(rules));
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.signIn(newPlayer());
  await phone.label('Synced');
  await setRules(rules.replace('allow create, update: if', 'allow create, update: if false &&'));
  await phone.tick(0);
  await phone.label('Sync error');
  await new Promise(r => setTimeout(r, 1500));
  assert.match(await phone.labelNow(), /Sync error/, 'still says so after Firestore takes its own copy back');
  assert.equal(await phone.ticked(), 1);
  assert.equal((await phone.stored('check:' + MON)).length, 1);
  await setRules(rules);
  await phone.tick(1);
  await phone.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 2);
});

test('first sign-in: a new account takes this device\'s data, and an empty device takes the account\'s', async t => {
  const player = newPlayer();
  const phone = await newDevice(t), laptop = await newDevice(t);
  await phone.open(MON);
  await phone.tick(0);
  await phone.signIn(player);
  await phone.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
  await laptop.open(MON);
  await laptop.signIn(player);
  await laptop.label('Synced');
  assert.equal(await laptop.ticked(), 1);
  assert.equal(await laptop.page.locator('#question-sheet.open').count(), 0, 'nothing to ask');
});

test('first sign-in with training on both sides asks, and does what was chosen', async t => {
  for(const [button, ticks] of [['Use cloud data', 1], ['Replace cloud with this device', 2]]){
    const player = newPlayer();
    const phone = await newDevice(t), laptop = await newDevice(t);
    await phone.open(MON); await phone.tick(0); await phone.signIn(player); await phone.label('Synced');
    await laptop.open(MON); await laptop.tick(1); await laptop.tick(2); await laptop.signIn(player);
    await laptop.page.click('#question-foot >> text=' + button);
    await laptop.label('Synced');
    assert.equal(await laptop.ticked(), ticks, button);
    assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, ticks, button);
    await until('the phone to match', async () => await phone.ticked() === ticks);
  }
});

// ---------- setup ----------
const question = device => device.page.textContent('#panel-setup.active #setup-title');
const answer = async (device, ...buttons) => { for(const b of buttons){ await device.page.click(b); await device.page.waitForTimeout(700); } };
const openNew = async t => { const device = await newDevice(t, { setup: true }); await device.open(MON, { wait: false }); await device.page.waitForSelector('#setup-start-now'); return device; };
const TO_WEEK = ['#setup-start-now', '#setup-adult', '#setup-next', '#goal-regular', '#equipment-gym'];
test('signing in from Welcome opens an account that has been through setup, without a question', async t => {
  const player = newPlayer(), phone = await newDevice(t), laptop = await openNew(t);
  await phone.open(MON); await phone.tick(0); await phone.signIn(player); await phone.label('Synced');
  await laptop.signIn(player);
  await laptop.drawn();
  assert.equal(await laptop.ticked(), 1);
  assert.equal(await laptop.page.locator('#question-sheet.open').count(), 0, 'nothing to ask');
});
test('an account that trained before there was a setup is asked only what is missing', async t => {
  const player = newPlayer(), phone = await newDevice(t), laptop = await openNew(t);
  await phone.open(MON); await phone.tick(0); await phone.signIn(player); await phone.label('Synced');
  await phone.evaluate(async () => { const s = await import('/js/storage/state.js'); delete s.settings.setupDone; delete s.settings.adult; await s.saveSettings(); });
  await until('the cloud to forget it', async () => !('setupDone' in (await cloudOf(phone.uid)).settings2));
  await laptop.signIn(player);
  await laptop.page.waitForSelector('.setup-note');
  assert.equal(await question(laptop), 'Are you 18 or older?');
  assert.equal(await laptop.page.textContent('.path-count'), '1 of 7');
  assert.equal(await laptop.page.locator('#question-sheet.open').count(), 0, 'nothing to ask');
});
test('games tapped in setup never put an account\'s training up for choice', async t => {
  const player = newPlayer(), phone = await newDevice(t), laptop = await openNew(t);
  await phone.open(MON); await phone.tick(0); await phone.signIn(player); await phone.label('Synced');
  await answer(laptop, ...TO_WEEK, '#day-Tuesday', '#setup-next');
  assert.equal(await question(laptop), 'When is your season?');
  await laptop.signIn(player);
  await laptop.drawn();
  assert.equal(await laptop.page.locator('#question-sheet.open').count(), 0, 'nothing to ask');
  assert.equal(await laptop.ticked(), 1);
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
});
test('an empty account changes nothing, and setup goes to it once it is done', async t => {
  const phone = await openNew(t);
  await phone.signIn(newPlayer());
  await phone.page.waitForFunction(() => /no training yet/.test(document.querySelector('#setup-account').textContent));
  await phone.page.click('#setup-start-now');
  await answer(phone, '#setup-adult'); await phone.page.fill('#setup-name', 'Sam');
  await answer(phone, '#setup-next', '#goal-regular', '#equipment-gym', '#day-Tuesday', '#setup-next', '#setup-no-season', '#watch-none', '#setup-done');
  await phone.drawn(); await phone.label('Synced');
  const { settings2 } = await until('the answers in the cloud', async () => { const c = await cloudOf(phone.uid); return c.settings2?.setupDone && c; });
  assert.deepEqual([settings2.adult, settings2.name, settings2.setupDone, settings2.foundationStart], [true, 'Sam', MON, MON]);
});
// The button itself, and then what an iPhone's home screen app does: Google's page takes the place of this one, and the app opens again.
test('an account made with Welcome\'s button gets the answers, also when the app was opened again in between', async t => {
  for(const again of [false, true]){
    const phone = await openNew(t);
    if(again){
      await phone.evaluate(async () => { const { metaGet, metaSet } = await import('/js/storage/local.js'); metaSet('setup', { ...metaGet('setup', null), signing: true }); });
      await phone.signIn(newPlayer());
      await phone.page.reload();
    } else {
      await googleAnswers(phone, null);
      await answer(phone, '#setup-sign-in');   // and the wait after it, or the next one is a double tap
      assert.equal(await question(phone), 'Train for ultimate, planned around your games.', 'a closed window changes nothing');
      await googleAnswers(phone, newPlayer());
      await phone.page.click('#setup-sign-in');
    }
    await phone.page.waitForFunction(() => /no training yet/.test(document.querySelector('#setup-account')?.textContent));
    assert.equal(await phone.page.locator('#setup-sign-in').count(), 0);
    await answer(phone, '#setup-start-now', '#setup-adult');
    await phone.page.fill('#setup-name', 'Sam');
    await answer(phone, '#setup-next');
    const uid = await phone.evaluate(async () => (await import('/js/storage/sync.js')).Sync.user.uid);
    await until('the name in the cloud', async () => (await cloudOf(uid)).settings2?.name === 'Sam');
  }
});
test('a sign-in that waits for Firebase says so, and is dropped once the player has gone on', async t => {
  const phone = await newDevice(t, { setup: true }), held = [];
  await phone.context.route('**/vendor/firebase/firebase-auth.js', route => { held.push(route); });
  await phone.open(MON, { wait: false });
  await phone.page.waitForSelector('#setup-sign-in');
  await until('Firebase to be asked for', async () => held.length);
  await phone.page.click('#setup-sign-in');
  assert.equal(await phone.page.textContent('#setup-account [role="status"]'), 'Connecting to Google…');
  await phone.page.waitForTimeout(700);
  await answer(phone, '#setup-start-now');
  const opened = []; phone.context.on('page', p => opened.push(p));
  const before = await phone.page.locator('.toast').count();
  await phone.context.unroute('**/vendor/firebase/firebase-auth.js');
  for(const route of held) await route.continue();
  await until('Firebase', async () => phone.evaluate(async () => !!(await import('/js/storage/sync.js')).Sync.auth));
  await phone.page.waitForTimeout(1500);
  assert.equal(await question(phone), 'Are you 18 or older?');
  assert.deepEqual([opened.length, await phone.page.locator('.toast').count()], [0, before]);
});
test('a connection that leads nowhere is not a sync error, and says what to do', async t => {
  const phone = await openNew(t);
  await googleAnswers(phone, null);
  await phone.evaluate(async () => { const { Sync } = await import('/js/storage/sync.js'); Sync.fb.auth = { ...Sync.fb.auth, signInWithPopup: async () => { throw Object.assign(new Error('Firebase: Error (auth/internal-error).'), { code: 'auth/internal-error' }); } }; });
  await phone.page.click('#setup-sign-in');
  await phone.page.waitForSelector('.toast:has-text("Check your connection and try again")');
  assert.doesNotMatch(await phone.labelNow(), /error/i);
  assert.equal(await phone.page.locator('#setup-sign-in').count(), 1);
});
test('a first sign-in from Welcome that loses signal says so, and can be tried again', async t => {
  const phone = await openNew(t);
  await googleAnswers(phone, newPlayer());
  await phone.context.route('http://127.0.0.1:8085/**', route => route.abort());
  await phone.page.click('#setup-sign-in');
  await phone.page.waitForSelector('#setup-again', { timeout: 60000 });
  assert.equal(await phone.page.locator('#setup-start-now').count(), 1, 'it never has to wait');
  await phone.context.unroute('http://127.0.0.1:8085/**');
  await phone.page.click('#setup-again');
  await phone.page.waitForFunction(() => /no training yet/.test(document.querySelector('#setup-account')?.textContent));
});

test('a first sign-in that loses signal does not treat the account as empty', async t => {
  const player = newPlayer();
  const phone = await newDevice(t), laptop = await newDevice(t);
  await phone.open(MON); await phone.tick(0); await phone.signIn(player); await phone.label('Synced');
  await laptop.open(MON); await laptop.tick(1);
  await laptop.context.route('http://127.0.0.1:8085/**', route => route.abort());
  await laptop.signIn(player);
  await laptop.label('Sync error');
  assert.equal(await laptop.evaluate(() => localStorage.getItem('husky__linkedUid')), null);
  await laptop.context.unroute('http://127.0.0.1:8085/**');
  await laptop.evaluate(async () => (await import('/js/storage/sync.js')).syncNow());
  await laptop.page.click('#question-foot >> text=Use cloud data');
  await laptop.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
});

test('signing out keeps the data here and stops syncing; one account never gets another\'s changes', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.signIn(newPlayer());
  await phone.tick(0);
  await phone.label('Synced');
  await phone.openSync();
  await phone.page.click('#sync-signout');
  await phone.label('Sign in to sync');
  await phone.page.click('.tab[data-tab="day"]');
  await phone.tick(1);
  assert.equal(await phone.ticked(), 2);
  assert.deepEqual(await phone.outbox(), []);
  await phone.open(TUE);
  assert.equal((await phone.stored('compliance'))[MON].status, 'partial', 'scores again as a device without an account');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
});

test('signing out with changes still to upload warns first', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.signIn(newPlayer());
  await phone.label('Synced');
  await phone.offline(true);
  await phone.tick(0);
  await phone.openSync();
  await phone.page.click('#sync-signout');
  await phone.page.click('#question-foot >> text=Stay signed in');
  await phone.offline(false);
  await phone.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
});

test('restoring a backup while signed in replaces the cloud copy too', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.tick(0);
  const backup = await phone.evaluate(async () => (await import('/js/storage/local.js')).snapshotLocalData());
  await phone.tick(1);
  await phone.logLift(MON, 200);
  await phone.signIn(newPlayer());
  await phone.label('Synced');
  await phone.openSync();
  await phone.page.click('#backup-first');
  await phone.page.setInputFiles('#import-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ keys: backup })) });
  await phone.page.click('#question-foot >> text=Restore');
  const cloud = await until('the restore to upload', async () => { const c = await cloudOf(phone.uid); return !Object.keys(c.overload || {}).length && c; });
  assert.equal(cloud['days-2026-03']['check:' + MON].length, 1);
  await phone.label('Synced');
  assert.equal((await phone.stored('check:' + MON)).length, 1);
});

test('left open overnight, the app asks the server again before it saves yesterday\'s score', async t => {
  const player = newPlayer();
  const phone = await newDevice(t), laptop = await newDevice(t);
  await phone.open(MON); await phone.signIn(player); await phone.label('Synced');
  // The phone sleeps. Meanwhile Monday is finished on the laptop.
  await phone.context.route('http://127.0.0.1:8085/**', route => route.abort());
  await phone.offline(true);
  await laptop.open(MON); await laptop.signIn(player); await laptop.label('Synced');
  await laptop.page.click('#status-change'); await laptop.page.click('#day-all');
  await laptop.label('Synced');
  // It wakes the next day: Firestore has not noticed the lost connection yet.
  await phone.evaluate(async () => {
    const { Sync } = await import('/js/storage/sync.js');
    Sync.loaded = 'server';
    const Now = Date;
    window.Date = class extends Now { constructor(...a){ if(a.length) super(...a); else super(Now.now() + 86400000); } static now(){ return Now.now() + 86400000; } };
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await until('the new day', () => phone.evaluate(async d => (await import('/js/storage/state.js')).todayStr === d, TUE));
  assert.deepEqual((await phone.outbox()).filter(id => /compliance|plan:/.test(id)), []);
  await phone.context.unroute('http://127.0.0.1:8085/**');
  await phone.offline(false);
  await until('Monday to be scored', async () => allDone(await cloudOf(phone.uid), MON));
});

// ---------- deleting the account ----------
const ACCOUNTS = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-breakside/accounts:query';
async function accountNamed(player){
  const res = await fetch(ACCOUNTS, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: '{}' });
  return ((await res.json()).userInfo || []).find(u => u.email === player + '@example.com') || null;
}
const DATA_HOST = 'http://127.0.0.1:8085/**';
const onlyMarker = async uid => { const c = await cloudOf(uid); return Object.keys(c).join() === 'deleted' && !Object.keys(c.deleted).length; };
const step = d => d.evaluate(() => JSON.parse(localStorage.getItem('husky__deleting') || '{}').step || null);

// A signed-in device with one exercise ticked, everything uploaded.
async function trained(t, player, options){
  const d = await newDevice(t, options);
  await d.open(MON);
  await d.signIn(player);
  await d.tick(0);
  await d.label('Synced');
  return d;
}
async function askToDelete(d, choice = 'keep data on this device'){
  await d.openSync();
  await d.page.click('#delete-account');
  await d.page.click('#question-foot >> text=' + choice);
}
// Stands in for Google's window, which needs apis.google.com. The answer is a real
// sign-in to the emulator. null is a closed window.
function googleAnswers(d, player){
  return d.evaluate(async who => {
    const { Sync, syncInit } = await import('/js/storage/sync.js');
    await syncInit();
    const A = Sync.fb.auth;
    const signInWithPopup = async auth => {
      if(!who) throw Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' });
      return A.signInWithCredential(auth, A.GoogleAuthProvider.credential(JSON.stringify({ sub: who, email: who + '@example.com', email_verified: true })));
    };
    Sync.fb = { ...Sync.fb, auth: { ...A, signInWithPopup } };
  }, player);
}
async function deleteWithGoogle(d, player, choice, as = player){
  await googleAnswers(d, as);
  await askToDelete(d, choice);
}
const toastSays = (d, text) => d.page.waitForSelector('.toast:has-text("' + text + '")', { timeout: 40000 });

test('deleting an account removes the cloud data and the account, and keeps this device\'s data', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  await deleteWithGoogle(phone, player);
  await toastSays(phone, 'Your data stays on this device');
  await phone.label('Sign in to sync');
  assert.ok(await onlyMarker(phone.uid));
  assert.equal(await accountNamed(player), null);
  assert.equal(await phone.ticked(), 1);
  assert.equal(await step(phone), null);
  await phone.page.click('.tab[data-tab="day"]');
  await phone.tick(1);
  assert.deepEqual(await phone.outbox(), []);
  // Signing up again is a new account, which takes this device's data.
  await phone.signIn(player);
  await phone.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 2);
});

test('deleting this device\'s data too leaves nothing of the player\'s in the browser', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  await deleteWithGoogle(phone, player, 'and data on this device');
  await toastSays(phone, 'the data on this device are deleted');
  await phone.label('Sign in to sync');
  assert.ok(await onlyMarker(phone.uid));
  assert.equal(await phone.ticked(), 0);
  const left = await phone.evaluate(() => Object.values(localStorage).join() + Object.keys(localStorage).join());
  assert.ok(!left.includes(phone.uid) && !left.includes(player));
  assert.deepEqual(await phone.evaluate(async uid => {
    const found = [];
    for(const { name } of await indexedDB.databases()){
      const db = await new Promise((ok, no) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = no; });
      for(const store of db.objectStoreNames){
        const all = await new Promise((ok, no) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result); r.onerror = no; });
        if(JSON.stringify(all).includes(uid)) found.push(name + '/' + store);
      }
      db.close();
    }
    return found;
  }, phone.uid), []);
});

test('without an account, this device\'s data can be deleted', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.tick(0);
  await phone.openSync();
  await phone.page.click('#delete-device');
  await phone.page.click('#question-foot >> text=Cancel');
  assert.equal((await phone.stored('check:' + MON)).length, 1);
  await phone.page.click('#delete-device');
  await phone.page.click('#question-foot >> text=Delete everything here');
  await toastSays(phone, 'All data on this device is deleted');
  assert.equal(await phone.ticked(), 0);
});

test('the wrong Google account, a closed window, no signal or unsynced changes delete nothing', async t => {
  const player = newPlayer(), other = newPlayer();
  const phone = await trained(t, player);
  await deleteWithGoogle(phone, player, undefined, other);
  await toastSays(phone, 'different Google account');
  assert.equal(await accountNamed(other), null, 'no account is left behind for it');
  assert.equal(await step(phone), null);

  await deleteWithGoogle(phone, player, undefined, null);
  await toastSays(phone, 'You didn\'t sign in');
  assert.equal(await step(phone), null);

  await phone.context.route(DATA_HOST, r => r.abort());
  await phone.offline(true);
  await phone.page.click('#delete-account');
  await toastSays(phone, 'needs a connection');
  await phone.context.unroute(DATA_HOST);
  await phone.offline(false);
  await phone.page.click('.tab[data-tab="day"]');
  await phone.tick(1);
  await phone.label('Synced');
  assert.ok(await accountNamed(player));
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 2);
});

test('other devices stop syncing, keep their data and put nothing back', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  const devices = [];
  for(let i = 0; i < 3; i++){
    const d = await newDevice(t);
    await d.open(MON);
    await d.signIn(player);
    await d.label('Synced');
    await until('the tick', async () => await d.ticked() === 1);
    devices.push(d);
  }
  const [open, closed, unsent] = devices;
  await closed.page.close(); closed.page = null;
  await unsent.context.route(DATA_HOST, r => r.abort());
  await unsent.offline(true);
  await unsent.tick(1);
  await deleteWithGoogle(phone, player);
  await toastSays(phone, 'Your data stays on this device');

  await open.page.click('#question-foot >> text=OK');
  await open.label('Sign in to sync');
  assert.equal(await open.ticked(), 1);
  assert.equal(await open.evaluate(() => localStorage.getItem('husky__linkedUid')), null);

  await unsent.context.unroute(DATA_HOST);
  await unsent.offline(false);
  await until('the third device to notice', async () => /Sign in/.test(await unsent.labelNow()));
  assert.equal(await unsent.ticked(), 2);

  // Reopened the same day: the emulator answers an expired sign-in for a deleted account differently from Google.
  await closed.open(MON);
  await closed.label('Sign in to sync');
  await closed.openSync();
  await closed.page.click('text=Use without an account >> nth=-1');
  await until('it to unlink', () => closed.evaluate(() => localStorage.getItem('husky__linkedUid') === null));
  await closed.open(TUE);
  await until('it to carry on alone', async () => (await closed.stored('compliance'))[MON]?.status === 'partial');
  assert.ok(await onlyMarker(phone.uid));
});

test('closing the app part-way never brings the cloud copy back, and it can be finished or undone', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  // The account can't be deleted: the data goes, the account stays.
  await phone.context.route('**/accounts:delete**', r => r.abort());
  await deleteWithGoogle(phone, player);
  await toastSays(phone, 'confirm that the account is');
  assert.equal(await step(phone), 'account');
  assert.ok(await onlyMarker(phone.uid));
  // Reopened, and used: still nothing goes up.
  await phone.open(MON);
  await phone.label('Deleting account');
  await phone.tick(1);
  await phone.page.waitForTimeout(1500);
  assert.ok(await onlyMarker(phone.uid));
  // Another device signs in and is told, rather than filling the account again.
  const laptop = await newDevice(t);
  await laptop.open(MON);
  await laptop.tick(0);
  await laptop.signIn(player);
  await laptop.page.waitForSelector('#question-foot >> text=Use this account again');
  assert.ok(await onlyMarker(phone.uid));
  await laptop.page.close(); laptop.page = null;
  // Undone.
  await phone.openSync();
  await phone.page.click('#delete-keep');
  await phone.label('Synced');
  const back = await cloudOf(phone.uid);
  assert.equal(back['days-2026-03']['check:' + MON].length, 2);
  assert.equal(back.deleted, undefined);
  // Again, and finished after reopening.
  await deleteWithGoogle(phone, player);
  await toastSays(phone, 'confirm that the account is');
  await phone.context.unroute('**/accounts:delete**');
  await phone.open(MON);
  await phone.openSync();
  await googleAnswers(phone, player);
  await phone.page.click('#delete-finish');
  await toastSays(phone, 'Your data stays on this device');
  assert.equal(await accountNamed(player), null);
  assert.ok(await onlyMarker(phone.uid));
});

test('if signal is lost as the data is deleted, the server decides what is said', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  // The delete is refused before it reaches the server.
  await phone.context.route('**:commit', r => r.abort());
  await phone.context.route('**/Write/**', r => r.abort());
  await phone.evaluate(uid => localStorage.setItem('husky__deleting', JSON.stringify({ uid, google: '', wipe: false, step: 'data', at: Date.now() })), phone.uid);
  await phone.open(MON);
  await toastSays(phone, 'Nothing was deleted');
  await phone.context.unroute('**:commit');
  await phone.context.unroute('**/Write/**');
  await phone.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
  // It reached the server, and the app closed before the answer.
  const gone = await cloudOf(phone.uid);
  await phone.page.close(); phone.page = null;
  for(const doc of Object.keys(gone)) await fetch(DOCS + '/users/' + phone.uid + '/data/' + doc, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await fetch(DOCS + '/users/' + phone.uid + '/data/deleted', { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: { e: { mapValue: { fields: {} } } } }) });
  const blank = await phone.context.newPage();
  await blank.goto('http://localhost:' + server.address().port + '/brand/app-icon.svg');
  await blank.evaluate(uid => localStorage.setItem('husky__deleting', JSON.stringify({ uid, google: '', wipe: false, step: 'data', at: Date.now() })), phone.uid);
  await blank.close();
  await phone.open(MON);
  await toastSays(phone, 'Your cloud data is deleted');
  assert.equal(await step(phone), 'account');
  assert.ok(await onlyMarker(phone.uid));
});

test('a second tab stops with the first', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  const tab = await phone.context.newPage();
  await phone.setClock(tab, MON);
  await tab.goto(phone.page.url());
  await until('the second tab: Synced', async () => (await tab.textContent('#sync-button')).includes('Synced'));
  await deleteWithGoogle(phone, player);
  await toastSays(phone, 'Your data stays on this device');
  await until('the second tab: Sign in to sync', async () => (await tab.textContent('#sync-button')).includes('Sign in to sync'));
  await phone.page.waitForTimeout(1000);
  assert.ok(await onlyMarker(phone.uid));
  assert.equal(await accountNamed(player), null);
});

// Deletes this device's data, as the button does. The page reloads.
const deleteHere = d => d.evaluate(async () => {
  const { deleteDeviceData } = await import('/js/storage/account.js');
  const { host } = await import('/js/storage/host.js');
  host.choose = async () => true;
  setTimeout(deleteDeviceData);   // after this has answered, because the page reloads
});
async function secondTab(d){
  const page = await d.context.newPage();
  await d.setClock(page, MON);
  await page.goto(d.page.url());
  await page.waitForSelector('#day-parts');
  return Object.assign(Object.create(d), { page });
}
const GONE_HERE = 'All data on this device is deleted';

test('the tab that deleted the data says so, even if another tab cleared up first', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  // Another tab clears up between the reload being asked for and this page starting again.
  await phone.evaluate(() => addEventListener('pagehide', () => {
    sessionStorage.setItem('test-record', localStorage.getItem('husky__deleting'));
    localStorage.removeItem('husky__deleting');
  }));
  await deleteHere(phone);
  await toastSays(phone, GONE_HERE);
  // The other tab's signal can arrive late. It must not reload the message away.
  await phone.evaluate(() => {
    window.samePage = true;
    dispatchEvent(new StorageEvent('storage', { key: 'husky__deleting', oldValue: sessionStorage.getItem('test-record'), newValue: null }));
  });
  await phone.page.waitForTimeout(500);
  assert.equal(await phone.evaluate(() => window.samePage), true);
  await phone.page.reload();
  await phone.drawn();
  await phone.page.waitForTimeout(500);
  assert.equal(await phone.page.locator('.toast:has-text("is deleted")').count(), 0, 'said once');
});

test('a tab that saw one deletion still notices the next', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await deleteHere(phone);
  await toastSays(phone, GONE_HERE);
  await phone.pastSetup();
  await phone.tick(0);
  const other = await secondTab(phone);
  assert.equal(await other.ticked(), 1);
  await deleteHere(other);
  await toastSays(other, GONE_HERE);
  await until('the first tab to start again, empty', async () => await phone.ticked().catch(() => 1) === 0);
  await phone.pastSetup();
  await phone.tick(1);
  assert.equal(await (await secondTab(phone)).ticked(), 1, 'the old tick did not come back');
});

test('a slow tab does not wipe what was logged after the data was deleted', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  // The data is being deleted, and a tab starts clearing up but is held for the full 3 seconds.
  await phone.evaluate(() => localStorage.setItem('husky__deleting', JSON.stringify({ wipe: true, deviceOnly: true, step: 'cleanup', at: 5, id: 5 })));
  const slow = await phone.context.newPage();
  await phone.setClock(slow, MON);
  await slow.addInitScript(() => { indexedDB.deleteDatabase = () => { window.clearing = true; return {}; }; });
  await slow.goto(phone.page.url());
  await slow.waitForFunction(() => window.clearing);
  // Meanwhile this tab finishes, and the player trains.
  await phone.evaluate(() => localStorage.removeItem('husky__deleting'));
  await phone.tick(0);
  assert.equal(await slow.locator(PART).count(), 0, 'the slow tab is still clearing up');
  await slow.waitForSelector(PART);
  assert.equal(await (await secondTab(phone)).ticked(), 1);
});

test('if there is no room to delete this device\'s data, it says so', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.tick(0);
  await phone.evaluate(() => {
    let n = 0;
    for(let size = 1 << 20; size >= 1; size >>= 1) try { for(;;) localStorage.setItem('fill' + (n++), 'x'.repeat(size)); } catch(e){}
  });
  await deleteHere(phone);
  await toastSays(phone, 'Nothing was deleted');
  assert.equal(await phone.ticked(), 1);
  await phone.page.reload();
  await phone.drawn();
  assert.equal(await phone.ticked(), 1);
  assert.equal(await phone.page.locator('.toast:has-text("is deleted")').count(), 0);
});

test('Keep my account never uploads to an account that has gone, nor over newer training', async t => {
  // The account was deleted, but the answer was lost.
  const player = newPlayer();
  const phone = await trained(t, player);
  await phone.context.route('**/accounts:delete**', async r => { await r.fetch(); await r.abort(); });
  await deleteWithGoogle(phone, player, 'and data on this device');
  await toastSays(phone, 'confirm that the account is');
  assert.equal(await accountNamed(player), null);
  await phone.page.click('#delete-keep');
  await toastSays(phone, 'Your data stays on this device');
  assert.equal(await phone.ticked(), 1);
  assert.ok(await onlyMarker(phone.uid));

  // Another device started the account again.
  const other = newPlayer();
  const old = await trained(t, other);
  await old.context.route('**/accounts:delete**', r => r.abort());
  await deleteWithGoogle(old, other);
  await toastSays(old, 'confirm that the account is');
  const laptop = await newDevice(t);
  await laptop.open(MON);
  await laptop.tick(0);
  await laptop.tick(1);
  await laptop.signIn(other);
  await laptop.page.click('#question-foot >> text=Use this account again');
  await laptop.label('Synced');
  await old.page.click('#delete-keep');
  await old.page.click('#question-foot >> text=Use cloud data');
  await old.label('Synced');
  assert.equal(await laptop.ticked(), 2);
  assert.equal((await old.stored('check:' + MON)).length, 2);
  assert.equal((await cloudOf(old.uid))['days-2026-03']['check:' + MON].length, 2);
});

test('only one tab can delete at a time', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  const tab = await phone.context.newPage();
  await phone.setClock(tab, MON);
  await tab.goto(phone.page.url());
  await until('the second tab: Synced', async () => (await tab.textContent('#sync-button')).includes('Synced'));
  await phone.openSync();
  await phone.page.click('#delete-account');
  await phone.page.waitForSelector('#question-sheet.open');
  await tab.bringToFront();
  await tab.click('#sync-button');
  await tab.click('#delete-account');
  await toastSays({ page: tab }, 'already being deleted');
  assert.equal(await tab.locator('#question-sheet.open').count(), 0);
  assert.equal(await step(phone), null);
});

test('with storage full, nothing is deleted', async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  await phone.evaluate(() => {
    let text = 'x'.repeat(1 << 20);
    for(let i = 0; text; i++) try { localStorage.setItem('filler' + i, text); } catch(e){ text = text.slice(0, text.length >> 1); }
  });
  await deleteWithGoogle(phone, player, 'and data on this device');
  await toastSays(phone, 'storage is full');
  assert.ok(await accountNamed(player));
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
});

// The rest use Google's real window, or real page change, up to the emulator's own
// account chooser. Firebase loads a script from apis.google.com for them. Where that
// is blocked they are skipped, except on GitHub, where nothing may be skipped.
const googleReachable = !!process.env.CI || await fetch('https://apis.google.com/js/api.js').then(r => r.ok, () => false);
const needsGoogle = { skip: googleReachable ? false : 'apis.google.com is blocked here' };
// The chooser draws its accounts first, then loads a script from unpkg.com, and only after that listens
// for clicks. On a slow connection to that site a click was lost and the window stayed open.
async function chooseGoogle(page, player){
  await page.waitForLoadState('load');
  await page.locator('.js-reuse-account', { hasText: player + '@example.com' }).first().click();
}

test('deleting an account through Google\'s real window', needsGoogle, async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  const opened = phone.page.waitForEvent('popup');
  await askToDelete(phone);
  const google = await opened;
  // Closing it at once has hung on GitHub, perhaps because it was still loading.
  await google.waitForLoadState();
  await limited('closing Google\'s window', google.close());
  await toastSays(phone, 'You didn\'t sign in');
  await phone.label('Synced');
  const popup = phone.page.waitForEvent('popup');
  await askToDelete(phone);
  await chooseGoogle(await popup, player);
  await toastSays(phone, 'Your data stays on this device');
  assert.equal(await accountNamed(player), null);
  assert.ok(await onlyMarker(phone.uid));
});

test('the installed iPhone app deletes through Google\'s page in the same window', needsGoogle, async t => {
  const player = newPlayer();
  const phone = await trained(t, player);
  await phone.context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await phone.open(MON);
  await phone.label('Synced');
  // Back without choosing: nothing is deleted, and syncing goes on.
  await askToDelete(phone);
  await phone.page.waitForURL(/9099/);
  await phone.page.goBack();
  await until('the record to go', async () => await step(phone).catch(() => 'wait') === null);
  await phone.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
  await phone.open(MON);
  await phone.label('Synced');
  await askToDelete(phone);
  await phone.page.waitForURL(/9099/);
  await chooseGoogle(phone.page, player);
  await toastSays(phone, 'Your data stays on this device');
  assert.equal(await accountNamed(player), null);
  assert.ok(await onlyMarker(phone.uid));
});
