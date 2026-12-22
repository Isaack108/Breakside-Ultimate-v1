// Copies the Firebase SDK the app uses from node_modules/ into vendor/firebase/.
//
// The app loads these files from its own address, so sign-in and saved data work
// from the offline copy. Google's builds import each other from gstatic.com; that
// address is replaced with the file next to them.
//
// To update: change the version of "firebase" in package.json, run "npm install",
// then this, then "npm run test:firebase".

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FROM = path.join(ROOT, 'node_modules', 'firebase');
const TO = path.resolve(process.argv[2] || path.join(ROOT, 'vendor', 'firebase'));

fs.mkdirSync(TO, { recursive: true });
for(const file of ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js']){
  const js = fs.readFileSync(path.join(FROM, file), 'utf8')
    .replace(/from"https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-app\.js)"/g, 'from"./$1"')
    .replace(/\n+\/\/# sourceMappingURL=.*\s*$/, '\n');
  if(/from\s*["']https?:/.test(js)) throw new Error(file + ' still imports from another site');
  fs.writeFileSync(path.join(TO, file), js);
}
