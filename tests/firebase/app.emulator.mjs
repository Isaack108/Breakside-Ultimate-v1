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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
let site, server, browser, players = 0;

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
  await browser?.close();
  server?.close();
  if(site) fs.rmSync(site, { recursive: true, force: true });
});

async function setRules(content){
  const res = await fetch(RULES, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }) });
  assert.ok(res.ok, await res.text());
}

// ---------- players, devices and the cloud ----------
const newPlayer = () => 'player' + (++players) + '-' + process.pid;

async function newDevice(t, { offlineCopy = false } = {}){
  const context = await browser.newContext({ timezoneId: 'America/New_York', locale: 'en-US' });
  t.after(() => context.close());
  return {
    context,
    // Opens the app on a date, replacing the page that was open.
    async open(date, { wait = true } = {}){
      if(this.page) await this.page.close();
      this.page = await context.newPage();
      this.page.on('dialog', d => d.accept());
      await this.page.addInitScript(noon => {
        const shift = new Date(noon).getTime() - Date.now(), Real = Date;
        window.Date = class extends Real {
          constructor(...a){ if(a.length) super(...a); else super(Real.now() + shift); }
          static now(){ return Real.now() + shift; }
        };
      }, date + 'T12:00');
      await this.page.goto('http://localhost:' + server.address().port + '/breakside.html?emulators=1' + (offlineCopy ? '&sw=1' : ''));
      if(wait) await this.drawn();
      if(offlineCopy) await this.page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
      return this;
    },
    drawn(){ return this.page.waitForSelector('#hp-dv-rows'); },
    async signIn(player){
      await this.page.evaluate(async who => {
        const { Sync, syncInit } = await import('/js/storage/sync.js');
        await syncInit();
        const A = Sync.fb.auth;
        await A.signInWithCredential(Sync.auth, A.GoogleAuthProvider.credential(JSON.stringify({ sub: who, email: who + '@example.com', email_verified: true })));
      }, player);
      this.uid = await this.page.evaluate(async () => (await import('/js/storage/sync.js')).Sync.user?.uid);
      return this;
    },
    label(text, timeout = 20000){
      return this.page.waitForFunction(want => document.querySelector('#hp-sync-pill').textContent.includes(want), text, { timeout });
    },
    labelNow(){ return this.page.textContent('#hp-sync-pill'); },
    // Ticks the nth exercise on Today, the way a player does.
    async tick(n = 0){
      const box = this.page.locator('#hp-dv-rows .hp-checkbox').nth(n);
      await box.click();
      await this.page.waitForFunction(i => document.querySelectorAll('#hp-dv-rows .hp-checkbox')[i].classList.contains('checked'), n);
    },
    ticked(){ return this.page.locator('#hp-dv-rows .hp-checkbox.checked').count(); },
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
  await main.page.click('#hp-dv-all');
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
  assert.equal(await laptop.page.locator('#hp-choice-modal.open').count(), 0, 'nothing to ask');
});

test('first sign-in with training on both sides asks, and does what was chosen', async t => {
  for(const [button, ticks] of [['Use cloud data', 1], ['Replace cloud with this device', 2]]){
    const player = newPlayer();
    const phone = await newDevice(t), laptop = await newDevice(t);
    await phone.open(MON); await phone.tick(0); await phone.signIn(player); await phone.label('Synced');
    await laptop.open(MON); await laptop.tick(1); await laptop.tick(2); await laptop.signIn(player);
    await laptop.page.click('#hp-choice-foot >> text=' + button);
    await laptop.label('Synced');
    assert.equal(await laptop.ticked(), ticks, button);
    assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, ticks, button);
    await until('the phone to match', async () => await phone.ticked() === ticks);
  }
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
  await laptop.page.click('#hp-choice-foot >> text=Use cloud data');
  await laptop.label('Synced');
  assert.equal((await cloudOf(phone.uid))['days-2026-03']['check:' + MON].length, 1);
});

test('signing out keeps the data here and stops syncing; one account never gets another\'s changes', async t => {
  const phone = await newDevice(t);
  await phone.open(MON);
  await phone.signIn(newPlayer());
  await phone.tick(0);
  await phone.label('Synced');
  await phone.page.click('#hp-sync-pill');
  await phone.page.click('#hp-sync-signout');
  await phone.label('Sign in to sync');
  await phone.page.click('.hp-tab[data-panel="day"]');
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
  await phone.page.click('#hp-sync-pill');
  await phone.page.click('#hp-sync-signout');
  await phone.page.click('#hp-choice-foot >> text=Stay signed in');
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
  await phone.page.click('#hp-sync-pill');
  await phone.page.setInputFiles('#hp-import-file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ keys: backup })) });
  await phone.page.click('#hp-choice-foot >> text=Restore');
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
  await laptop.page.click('#hp-dv-all');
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
