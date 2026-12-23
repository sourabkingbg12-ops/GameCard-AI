import express from 'express';
import cors from 'cors';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFile } from 'node:fs/promises';
const app=express(),port=process.env.PORT||3000;
const allowedOrigins=(process.env.FRONTEND_ORIGIN||'').split(',').map(value=>value.trim()).filter(Boolean);
allowedOrigins.push('https://gamecard-f0dc9.web.app','https://gamecard-f0dc9.firebaseapp.com');
app.use(cors({origin:(origin,callback)=>callback(null,!origin||allowedOrigins.includes(origin))}));app.use(express.json());
let firestore;
async function catalog(){
  if(!process.env.FIREBASE_SERVICE_ACCOUNT&&!process.env.FIREBASE_SERVICE_ACCOUNT_FILE)throw new Error('Set FIREBASE_SERVICE_ACCOUNT_FILE or FIREBASE_SERVICE_ACCOUNT');
  if(!firestore){const raw=process.env.FIREBASE_SERVICE_ACCOUNT_FILE?await readFile(process.env.FIREBASE_SERVICE_ACCOUNT_FILE,'utf8'):process.env.FIREBASE_SERVICE_ACCOUNT;const credentials=JSON.parse(raw);const app=getApps()[0]||initializeApp({credential:cert(credentials)});firestore=getFirestore(app)}
  const names=['games','gpus','cpus','meta','components.extra'];
  const snapshots=await Promise.all(names.map(name=>firestore.collection(name).get()));
  const rows=snapshots.map(s=>s.docs.map(d=>d.data()));
  const [games,gpus,cpus,meta,extra]=rows;
  if(!games.length||!gpus.length||!cpus.length)throw new Error('Firestore catalog is empty; import the catalog data first');
  return{games,gpus,cpus,meta:meta[0]||{},extra:extra[0]||{}};
}
app.get('/api/health',(_req,res)=>res.json({ok:Boolean(process.env.FIREBASE_SERVICE_ACCOUNT||process.env.FIREBASE_SERVICE_ACCOUNT_FILE),storage:'firestore'}));
app.get('/api/catalog',async(_req,res)=>{try{res.set('Cache-Control','public, max-age=300');res.json(await catalog())}catch(e){console.error(e);res.status(500).json({error:'Catalog unavailable'})}});
app.listen(port,()=>console.log(`GameCard API listening on ${port}`));
