import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {resolveArtwork} from '../src/renderer/ArtworkAssets.ts';

const assets=join(import.meta.dirname,'../assets');
const master=JSON.parse(readFileSync(join(assets,'oracle-art/manifest.json'),'utf8'));
const legacy=JSON.parse(readFileSync(join(assets,'pbr_pilots/manifest_pbr.json'),'utf8'));
const mobile=JSON.parse(readFileSync(join(assets,'mobile-art/manifest.json'),'utf8'));
const marseille=JSON.parse(readFileSync(join(import.meta.dirname,'../src/data/decks/marseille.json'),'utf8'));
const deck=JSON.parse(readFileSync(join(import.meta.dirname,'../src/data/decks/belline.json'),'utf8'));

test('Illustrated astral collection overrides legacy pilots consistently on desktop and mobile',()=>{
  const expected=Array.from({length:44},(_,i)=>'belline_'+String(i+1).padStart(2,'0'));
  for(let i=0;i<22;i++)expected.push('marseille_'+String(i).padStart(2,'0'));
  assert.deepEqual(master.cards,expected);
  for(const compact of [false,true]){
    const catalog=resolveArtwork(legacy,mobile,compact,master);
    for(const id of expected){
      assert.deepEqual(catalog.cards.get(id),{prefix:'/oracle-art/'+id,extension:'webp',materialPrefix:'/oracle-art/paper'});
      const c=deck.cards.concat(marseille.cards).find(c=>c.id===id);
      assert.equal(c.pbrAssets.albedo,'oracle-art/'+id+'_albedo.webp');
      assert.equal(c.pbrAssets.iridescence,0);
    }
    assert.ok(catalog.cards.has('belline_00'));
    assert.ok(catalog.cards.has('belline_29'));
  }
});

test('Optional edition manifest cannot inject paths and old fallback remains usable',()=>{
  const bad={version:1,cards:[null,'../../secret','belline_01/abc','http://example.test']};
  assert.deepEqual(resolveArtwork(legacy,mobile,true,bad).cards,resolveArtwork(legacy,mobile,true).cards);
  assert.equal(resolveArtwork(null,null,false,{version:7,cards:master.cards}).cards.size,0);
});

test('Complete illustrated pack is compressed, has correct physical aspect and is lazy-loadable',()=>{
  const dirs=['paper_normal.webp','paper_orm.webp',...master.cards.map(id=>id+'_albedo.webp')];
  let total=0;
  const faceSizes=[];
  for(const name of dirs){
    const buff=readFileSync(join(assets,'oracle-art',name));
    assert.equal(buff.toString('ascii',0,4),'RIFF');
    assert.equal(buff.toString('ascii',8,12),'WEBP');
    total+=statSync(join(assets,'oracle-art',name)).size;
    // Lossy VP8 or extended VP8X encode dimensions without needing a browser.
    if(name.endsWith('_albedo.webp')){
      faceSizes.push(buff.length);
      const type=buff.toString('ascii',12,16);
      const [w,h]=type==='VP8X'
        ?[1+buff.readUIntLE(24,3),1+buff.readUIntLE(27,3)]
        :[buff.readUInt16LE(26)&0x3fff,buff.readUInt16LE(28)&0x3fff];
      assert.deepEqual([w,h],name.startsWith('marseille_')?[528,960]:[580,980]);
    }
  }
  assert.equal(total,master.bytes);
  assert.ok(faceSizes.every(size=>size<=220_000));
  assert.ok(faceSizes.sort((a,b)=>b-a).slice(0,9).reduce((a,b)=>a+b,0)<2_000_000);
  assert.equal(master.faceWidth/master.faceHeight,58/98);
});

test('Illustrated metadata is preserved by deck regeneration',()=>{
  const parts=[1,2,3].flatMap(n=>JSON.parse(readFileSync(join(import.meta.dirname,'../src/data/decks/belline_part'+n+'.json'),'utf8')));
  parts.push(...JSON.parse(readFileSync(join(import.meta.dirname,'../src/data/decks/marseille_majors.json'),'utf8')));
  for(const id of master.cards){
    const original=parts.find(c=>c.id===id);
    const compiled=deck.cards.concat(marseille.cards).find(c=>c.id===id);
    assert.deepEqual(original.visualSymbolism,compiled.visualSymbolism);
    assert.deepEqual(original.pbrAssets,compiled.pbrAssets);
  }
});
