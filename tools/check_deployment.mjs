import assert from 'node:assert/strict';
const url=new URL(process.argv[2]);
assert.equal(url.protocol,'https:');
assert.equal(url.pathname,'/');
async function get(path){
  const res=await fetch(new URL(path,url),{redirect:'error',signal:AbortSignal.timeout(20000)});
  assert.equal(res.status,200,path);
  return res;
}
const index=await (await get('/')).text();
assert.ok(!index.includes('data-assets="compact"'),'Mobile-only build on VPS');
const info=await (await get('/build-info.json')).json();
if(process.argv[3])assert.equal(info.buildId,process.argv[3]);
assert.equal(info.oracleIllustratedCards,(await (await get('/oracle-art/manifest.json')).json()).cards.length);
assert.equal((await (await get('/rhosgobel/compact/manifest.json')).json()).version,1);
const entry=index.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
assert.ok(entry);
for(const path of [entry,'/refuge-wide.webp','/refuge-tall.webp','/rhosgobel/hdri/autumn_forest_02.hdr','/mobile-art/forest.webp']){
  const r=await get(path);
  assert.doesNotMatch(r.headers.get('content-type')||'',/text\/html/);
  assert.ok((await r.arrayBuffer()).byteLength>1024,path);
}
console.log('VPS OK',url.origin,info.buildId);
