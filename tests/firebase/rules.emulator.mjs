// firestore.rules, checked by the Firestore emulator.
// Not named *.test.js, so "npm test" leaves it out. Run it with "npm run test:firebase".

import { after, before, beforeEach, test } from 'node:test';
import fs from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, collectionGroup, deleteDoc, deleteField, doc, getDoc, getDocs, setDoc, setLogLevel, updateDoc
} from 'firebase/firestore';

setLogLevel('silent');   // every refusal is logged otherwise
const MINE = ['users', 'ann', 'data', 'compliance'], THEIRS = ['users', 'bob', 'data', 'compliance'];
const DATA = { e: { '2026-03-02': '{"p":9,"d":9}' } };
let env, ann, nobody;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rules',
    firestore: { host: '127.0.0.1', port: 8085, rules: fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') }
  });
  ann = env.authenticatedContext('ann').firestore();
  nobody = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), ...MINE), DATA);
    await setDoc(doc(c.firestore(), ...THEIRS), DATA);
  });
});

test('a player can read, list, add to, change and delete their own data', async () => {
  await assertSucceeds(getDoc(doc(ann, ...MINE)));
  await assertSucceeds(getDocs(collection(ann, 'users', 'ann', 'data')));
  await assertSucceeds(setDoc(doc(ann, 'users', 'ann', 'data', 'days-2026-03'), { e: { 'check:2026-03-02': '[]' } }, { merge: true }));
  await assertSucceeds(setDoc(doc(ann, ...MINE), { e: { '2026-03-03': '{}', '2026-03-02': deleteField() } }, { merge: true }));
  await assertSucceeds(setDoc(doc(ann, 'users', 'ann', 'data', 'events'), { e: { gone: deleteField() } }, { merge: true }));
  await assertSucceeds(deleteDoc(doc(ann, ...MINE)));
});

test('a player cannot read or write anyone else\'s data', async () => {
  await assertFails(getDoc(doc(ann, ...THEIRS)));
  await assertFails(getDocs(collection(ann, 'users', 'bob', 'data')));
  await assertFails(setDoc(doc(ann, ...THEIRS), DATA));
  await assertFails(setDoc(doc(ann, 'users', 'bob', 'data', 'new'), DATA));
  await assertFails(updateDoc(doc(ann, ...THEIRS), DATA));
  await assertFails(deleteDoc(doc(ann, ...THEIRS)));
});

test('nobody can list players or search across them', async () => {
  await assertFails(getDocs(collection(ann, 'users')));
  await assertFails(getDocs(collectionGroup(ann, 'data')));
});

test('without signing in there is no access', async () => {
  await assertFails(getDoc(doc(nobody, ...MINE)));
  await assertFails(getDocs(collection(nobody, 'users', 'ann', 'data')));
  await assertFails(setDoc(doc(nobody, ...MINE), DATA));
  await assertFails(deleteDoc(doc(nobody, ...MINE)));
});

test('everything outside a player\'s own data is closed', async () => {
  for(const p of [['users', 'ann'], ['users', 'ann', 'kv', 'x'], ['users', 'ann', 'data', 'x', 'more', 'y'], ['public', 'x']]){
    await assertFails(getDoc(doc(ann, ...p)));
    await assertFails(setDoc(doc(ann, ...p), DATA));
  }
});

test('only training documents can be saved', async () => {
  for(const bad of [{ e: 'text' }, { e: ['list'] }, { ...DATA, extra: 1 }, { other: {} }]){
    await assertFails(setDoc(doc(ann, ...MINE), bad));
    await assertFails(setDoc(doc(ann, 'users', 'ann', 'data', 'new'), bad));
  }
});
