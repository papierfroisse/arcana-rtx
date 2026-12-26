import { readFileSync,statSync,readdirSync,writeFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const root=resolve(process.argv[2]??'dist');
const html=readFileSync(join(root,'index.html'),'utf8');
const entry=html.match(/<script[^>]+type="module"[^>]+src="([^"]+\.js)"/)?.[1];
if(!entry)throw Error('Vite entry missing');
const entryBytes=readFileSync(join(root,entry));
const scripts=readdirSync(join(root,'assets')).filter(n=>n.endsWith('.js'));
const renderer=scripts.find(n=>n.startsWith('MysticSceneEngine-'));
if(!renderer)throw Error('3D renderer must be a separately loaded chunk');
const total=scripts.reduce((n,f)=>n+statSync(join(root,'assets',f)).size,0);
if(entryBytes.length>500_000||total>1_800_000)throw Error('JavaScript budget exceeded: '+entryBytes.length+' / '+total);
if(/modulepreload[^>]+MysticSceneEngine/.test(html))throw Error('Renderer must not preload on no-GPU clients');
const manifest=JSON.parse(readFileSync(join(root,'mobile-art/manifest.json'),'utf8'));
let bytes=statSync(join(root,'mobile-art/forest.webp')).size;
for(const card of manifest.cards)for(const map of ['albedo','normal','orm']){
  bytes+=statSync(join(root,'mobile-art',card+'_'+map+'.webp')).size;
}
if(bytes!==manifest.compactBytes)throw Error('Incomplete compact art pack');
console.log(`[mobile] Entry ${(entryBytes.length/1000).toFixed(0)} kB (${(gzipSync(entryBytes).length/1000).toFixed(0)} kB gzip); all scripts ${(total/1000).toFixed(0)} kB; art pack ${(bytes/1e6).toFixed(2)} MB`);
const edition=JSON.parse(readFileSync(join(root,'oracle-art/manifest.json'),'utf8'));
const sizes=edition.cards.map(id=>statSync(join(root,'oracle-art',id+'_albedo.webp')).size);
const shared=['paper_normal.webp','paper_orm.webp'].reduce((n,f)=>n+statSync(join(root,'oracle-art',f)).size,0);
const editionBytes=sizes.reduce((a,b)=>a+b,shared);
const drawBytes=sizes.sort((a,b)=>b-a).slice(0,9).reduce((a,b)=>a+b,shared);
if(editionBytes!==edition.bytes||sizes.some(size=>size>220_000)||drawBytes>=2_000_000)throw Error('Illustrated oracle pack incomplete or draw exceeds mobile budget');
console.log(`[mobile] Illustrated faces: ${edition.cards.length}, ${(editionBytes/1e6).toFixed(2)} MB total, up to ${(drawBytes/1e6).toFixed(2)} MB per nine-card draw, on demand`);

// A small, public, non-secret release fingerprint allows the VPS operator to
// identify the deployed build independently of browser or proxy caching.
const hash=createHash('sha256');
hash.update(html);
for(const script of scripts.sort())hash.update(readFileSync(join(root,'assets',script)));
hash.update(readFileSync(join(root,'oracle-art/manifest.json')));
for(const id of edition.cards.sort())hash.update(readFileSync(join(root,'oracle-art',id+'_albedo.webp')));
const buildId=hash.digest('hex').slice(0,16);
writeFileSync(join(root,'build-info.json'),JSON.stringify({
  version:1,buildId,oracleIllustratedCards:edition.cards.length,
  oracleEdition:edition.edition,
  illustratedFaceBytes:editionBytes
},null,2)+'\n');
console.log(`[release] /build-info.json — ${buildId}`);
