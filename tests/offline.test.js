'use strict';
// The offline copy (sw.js) and the published site (tools/build-site.mjs).
// The service worker runs here with stand-ins for the browser's cache and network.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://app.example/';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const filesIn = dir => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
  .map(e => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join('/')).sort();

// Everything the browser gives a service worker. `caches` can be shared to act as the same device later.
function startWorker(source, { device = new Map(), network = async () => new Response('from network') } = {}){
  const handlers = {};
  const calls = { fetched: [], skipped: 0 };
  const context = vm.createContext({
    URL, Response, Promise, Error,
    self: { location: { href: SITE + 'sw.js' }, addEventListener: (type, fn) => { handlers[type] = fn; },
      skipWaiting: () => { calls.skipped++; } },
    caches: {
      open: async name => {
        if(!device.has(name)) device.set(name, new Map());
        const saved = device.get(name);
        return { put: async (url, res) => { saved.set(url, await res.text()); },
          match: async url => saved.has(url) ? new Response(saved.get(url)) : undefined };
      },
      keys: async () => Array.from(device.keys()),
      delete: async name => device.delete(name)
    },
    fetch: async (request, options) => {
      const url = typeof request === 'string' ? request : request.url;
      calls.fetched.push({ url, options });
      return network(url);
    }
  });
  vm.runInContext(source + '\n;this.FILES = FILES; this.CACHE = CACHE;', context);
  const run = async type => { let work; handlers[type]({ waitUntil: p => { work = p; } }); await work; };
  return {
    files: Array.from(context.FILES), cache: context.CACHE, device, calls,
    install: () => run('install'), activate: () => run('activate'),
    message: data => handlers.message({ data }),
    // The text the worker answers with, or null when it leaves the request to the browser.
    get: async (url, method = 'GET') => {
      let answer = null;
      handlers.fetch({ request: { url: new URL(url, SITE).href, method }, respondWith: p => { answer = p; } });
      return answer && (await answer).text();
    }
  };
}

// A copy of what the builder reads, so a test can change files in it.
function copyOfProject(t){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'breakside-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for(const f of ['breakside.html', 'privacy.html', 'alert-trial.html', 'alert-trial-sw.js', 'alert-trial-manifest.json', 'manifest.json', 'sw.js', 'js', 'brand', 'css', 'fonts', 'tools', 'vendor']){
    fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true });
  }
  return dir;
}
function build(dir){
  execFileSync(process.execPath, [path.join(dir, 'tools', 'build-site.mjs')], { stdio: 'pipe' });
  return fs.readFileSync(path.join(dir, 'dist', 'sw.js'), 'utf8');
}

test('the offline copy has every module, and every file in it exists', () => {
  const { files } = startWorker(read('sw.js'));
  assert.deepEqual(files.filter(f => f.startsWith('js/')).sort(), filesIn(path.join(ROOT, 'js')).map(f => 'js/' + f));
  assert.deepEqual(files.filter(f => !fs.existsSync(path.join(ROOT, f))), []);
  assert.equal(new Set(files).size, files.length);
});

test('the offline copy has every file the pages and the manifest ask for, and nothing comes from another site', () => {
  const { files } = startWorker(read('sw.js'));
  const html = read('breakside.html') + read('privacy.html');
  const wanted = Array.from(html.matchAll(/<link [^>]*href="([^"]+)"|<script [^>]*src="([^"]+)"|<(?:img|source) [^>]*src(?:set)?="([^"]+)"|url\(['"]?([^)'"]+)/g), m => m[1] || m[2] || m[3] || m[4])
    .concat(JSON.parse(read('manifest.json')).icons.map(i => i.src));
  assert.ok(wanted.length > 40);
  // An address in a stylesheet starts from the stylesheet's own folder.
  const css = files.filter(f => f.endsWith('.css')), fonts = css.flatMap(f => Array.from(read(f).matchAll(/url\(['"]?([^)'"]+)/g), m => path.posix.join(path.posix.dirname(f), m[1])));
  assert.equal(css.length, 2);
  assert.equal(new Set(fonts).size, 5);   // four fonts, and the logo on the streak's screen
  assert.deepEqual(wanted.concat(fonts).filter(f => !files.includes(f)), []);
});

test('the app opens and runs from the saved copy with no network', async () => {
  const device = new Map();
  await startWorker(read('sw.js'), { device, network: async url => new Response('saved ' + url) }).install();
  const offline = startWorker(read('sw.js'), { device, network: async () => { throw new Error('no signal'); } });
  assert.equal(await offline.get('/'), 'saved ' + SITE + 'breakside.html');
  assert.equal(await offline.get('/?from=home#x'), 'saved ' + SITE + 'breakside.html');
  for(const f of offline.files) assert.equal(await offline.get('/' + f), 'saved ' + SITE + f);
  assert.deepEqual(offline.calls.fetched, []);
});

test('sign-in addresses, other sites and uploads are left to the browser', async () => {
  const sw = startWorker(read('sw.js'));
  await sw.install();
  for(const url of ['/__/auth/handler', '/__/auth/handler?state=x', '/__/auth/iframe', '/__/firebase/init.json', '/sw.js', '/js/', 'https://www.gstatic.com/js/app.js']){
    assert.equal(await sw.get(url), null, url);
  }
  assert.equal(await sw.get('/', 'POST'), null);
});

test('a version with one file missing is dropped, and the old one stays', async () => {
  const device = new Map();
  const v1 = startWorker(read('sw.js').replace("'dev'", "'v1'"), { device, network: async () => new Response('old') });
  await v1.install();
  await v1.activate();
  for(const network of [async url => new Response('new', { status: url.endsWith('js/util.js') ? 404 : 200 }),
    async url => { if(url.endsWith('js/util.js')) throw new Error('lost signal'); return new Response('new'); }]){
    const v2 = startWorker(read('sw.js').replace("'dev'", "'v2'"), { device, network });
    await assert.rejects(v2.install());
    assert.deepEqual(Array.from(device.keys()), ['breakside-v1']);
    assert.equal(await v1.get('/js/util.js'), 'old');
  }
});

test('a new version waits for the player, then replaces the old copy and only that', async () => {
  const device = new Map([['someone-elses-cache', new Map()]]);
  const v1 = startWorker(read('sw.js').replace("'dev'", "'v1'"), { device, network: async () => new Response('old') });
  await v1.install();
  await v1.activate();
  const v2 = startWorker(read('sw.js').replace("'dev'", "'v2'"), { device, network: async () => new Response('new') });
  await v2.install();
  assert.equal(v2.calls.skipped, 0);
  assert.equal(await v1.get('/js/app.js'), 'old');
  v2.message('something else');
  assert.equal(v2.calls.skipped, 0);
  v2.message('activate');
  assert.equal(v2.calls.skipped, 1);
  await v2.activate();
  assert.deepEqual(Array.from(device.keys()).sort(), ['breakside-v2', 'someone-elses-cache']);
  assert.equal(await v2.get('/js/app.js'), 'new');
});

test('the published site has the app files, the font licences and nothing else', t => {
  const dir = copyOfProject(t);
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'private');
  fs.writeFileSync(path.join(dir, 'js', 'notes.txt'), 'private');
  const { files } = startWorker(build(dir));
  const licences = ['fonts/big-shoulders-OFL.txt', 'fonts/instrument-sans-OFL.txt', 'vendor/firebase/LICENSE', 'vendor/tabler/LICENSE'];
  assert.deepEqual(filesIn(path.join(dir, 'dist')), files.concat('sw.js', licences).sort());
});

test('the published worker asks for each file by its hash, so files from two releases cannot mix', async t => {
  const { createHash } = require('node:crypto');
  const dir = copyOfProject(t);
  const sw = startWorker(build(dir));
  await sw.install();
  assert.equal(sw.calls.fetched.length, sw.files.length);
  for(const { url, options } of sw.calls.fetched){
    const data = fs.readFileSync(path.join(dir, 'dist', url.slice(SITE.length)));
    assert.equal(options.integrity, 'sha256-' + createHash('sha256').update(data).digest('base64'), url);
  }
});

test('the release name changes with any file, and only then', t => {
  const dir = copyOfProject(t);
  const name = () => startWorker(build(dir)).cache;
  const first = name();
  assert.match(first, /^breakside-[0-9a-f]{12}$/);
  assert.equal(name(), first);
  const seen = new Set([first]);
  for(const f of ['js/ui/today.js', 'breakside.html', 'brand/app-icon-192.png', 'sw.js']){
    fs.appendFileSync(path.join(dir, f), '\n');
    seen.add(name());
  }
  assert.equal(seen.size, 5);
});
