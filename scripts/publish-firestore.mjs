import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site/data');
const read = async name => JSON.parse(await readFile(path.join(root, `${name}.json`), 'utf8'));

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_FILE
  ? await readFile(process.env.FIREBASE_SERVICE_ACCOUNT_FILE, 'utf8')
  : process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) throw new Error('Missing Firebase credentials. Set FIREBASE_SERVICE_ACCOUNT_GAMECARD_F0DC9 in GitHub Actions, or FIREBASE_SERVICE_ACCOUNT_FILE for local publishing.');

const app = getApps()[0] || initializeApp({ credential: cert(JSON.parse(raw)) });
const db = getFirestore(app);

async function replaceCollection(name, rows, getId) {
  const collection = db.collection(name);
  const snapshot = await collection.get();
  const expected = new Set(rows.map(row => String(getId(row))));
  const operations = [
    ...rows.map(row => ({ type: 'set', ref: collection.doc(String(getId(row))), row })),
    ...snapshot.docs.filter(doc => !expected.has(doc.id)).map(doc => ({ type: 'delete', ref: doc.ref })),
  ];
  for (let start = 0; start < operations.length; start += 400) {
    const batch = db.batch();
    for (const operation of operations.slice(start, start + 400)) {
      if (operation.type === 'set') batch.set(operation.ref, operation.row);
      else batch.delete(operation.ref);
    }
    await batch.commit();
  }
  console.log(`${name}: ${rows.length} documents published`);
}

const [games, gpus, cpus, extra, meta] = await Promise.all([
  read('games'), read('gpus'), read('cpus'), read('components.extra'), read('meta'),
]);
if (!games.length || !gpus.length || !cpus.length) throw new Error('Refusing to publish an empty game or hardware catalog.');

await Promise.all([
  replaceCollection('games', games, row => row.id),
  replaceCollection('gpus', gpus, row => row.id),
  replaceCollection('cpus', cpus, row => row.id),
  replaceCollection('components.extra', [{ id: 'extra', ...extra }], row => row.id),
  replaceCollection('meta', [{ id: 'current', ...meta }], row => row.id),
]);
await app.delete();
