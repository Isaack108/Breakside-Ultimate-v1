// Puts the files to publish in dist/. "firebase deploy" runs this first.
//
// It copies the files listed in sw.js and nothing else, so docs, tests and the
// Strava proxy stay off the site. The published sw.js gets each file's hash and a
// release name made from all of them: the same files always give the same name,
// and any change gives a new one.
//
// Usage: node tools/build-site.mjs [output folder]

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'dist'));

// The licences of the fonts and Firebase have to travel with them, but the app never loads them.
const NOT_CACHED = ['fonts/inter-OFL.txt', 'fonts/jetbrains-mono-OFL.txt', 'fonts/oswald-OFL.txt', 'vendor/firebase/LICENSE'];

const sha256 = (data, encoding) => createHash('sha256').update(data).digest(encoding);

function replaceOnce(text, from, to){
  if(text.split(from).length !== 2) throw new Error('Expected exactly one "' + from + '" in sw.js');
  return text.replace(from, () => to);
}

const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const list = source.match(/^const FILES = \[([^\]]*)\];/m);
if(!list) throw new Error('Could not find the FILES list in sw.js');
const files = Array.from(list[1].matchAll(/'([^']+)'/g), m => m[1]);

const hashes = {};
for(const file of files) hashes[file] = 'sha256-' + sha256(fs.readFileSync(path.join(ROOT, file)), 'base64');
const version = sha256(source + JSON.stringify(hashes), 'hex').slice(0, 12);

let sw = replaceOnce(source, "const VERSION = 'dev';", 'const VERSION = ' + JSON.stringify(version) + ';');
sw = replaceOnce(sw, 'const HASHES = {};', 'const HASHES = ' + JSON.stringify(hashes, null, 2) + ';');

fs.rmSync(OUT, { recursive: true, force: true });
for(const file of files.concat(NOT_CACHED)){
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
}
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);
console.log('Release ' + version + ': ' + files.length + ' files in ' + OUT);
