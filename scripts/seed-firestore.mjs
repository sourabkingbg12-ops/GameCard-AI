import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if(!process.env.FIREBASE_SERVICE_ACCOUNT&&!process.env.FIREBASE_SERVICE_ACCOUNT_FILE)throw new Error('Set FIREBASE_SERVICE_ACCOUNT_FILE to your downloaded service account JSON path first.');
const credentials=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_FILE?await readFile(process.env.FIREBASE_SERVICE_ACCOUNT_FILE,'utf8'):process.env.FIREBASE_SERVICE_ACCOUNT);
const app=initializeApp({credential:cert(credentials)});
const db=getFirestore(app),dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../site/data');
const read=async name=>JSON.parse(await readFile(path.join(dir,`${name}.json`),'utf8'));
const groups=[['games',await read('games')],['gpus',await read('gpus')],['cpus',await read('cpus')],['components.extra',[{id:'extra',...(await read('components.extra'))}]],['meta',[{id:'current',...(await read('meta'))}]]];
for(const [collection,docs] of groups){for(let i=0;i<docs.length;i+=400){const batch=db.batch();for(const item of docs.slice(i,i+400)){const id=String(item.id||`entry-${i}`);batch.set(db.collection(collection).doc(id),item)}await batch.commit()}console.log(`${collection}: uploaded ${docs.length}`)}
await app.delete();
