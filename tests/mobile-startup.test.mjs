import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { canAttempt3D } from '../src/renderer/GraphicsSupport.ts';
import { resolveArtwork } from '../src/renderer/ArtworkAssets.ts';

const assets=join(import.meta.dirname,'../assets');
const compact=JSON.parse(readFileSync(join(assets,'mobile-art/manifest.json'),'utf8'));
const original=JSON.parse(readFileSync(join(assets,'pbr_pilots/manifest_pbr.json'),'utf8'));

test('WebGPU clients attempt the normal renderer, without creating a WebGL context',()=>{
  assert.equal(canAttempt3D(true,()=>{throw Error('should not create canvas')}),true);
});
test('WebGL2 preflight releases the temporary context and correctly handles an unavailable GPU',()=>{
  let released=false;
  assert.equal(canAttempt3D(false,()=>({getContext(type){
    assert.equal(type,'webgl2');
    return {getExtension(name){assert.equal(name,'WEBGL_lose_context');return {loseContext(){released=true}}}};
  }})),true);
  assert.equal(released,true);
  assert.equal(canAttempt3D(false,()=>({getContext:()=>null})),false);
  assert.equal(canAttempt3D(false,()=>{throw Error('blocked')}),false);
});
test('Desktop retains original texture sets; mobile resolves the same card IDs to compact assets',()=>{
  const desktop=resolveArtwork(original,compact,false);
  const mobile=resolveArtwork(original,compact,true);
  assert.deepEqual([...desktop.cards.keys()],[...mobile.cards.keys()]);
  assert.equal(mobile.cards.size,4);
  assert.equal(mobile.compactForest,true);
  assert.equal(desktop.compactForest,false);
  for(const [id,card] of mobile.cards){
    assert.equal(card.extension,'webp');
    assert.equal(desktop.cards.get(id).extension,'png');
    for(const map of ['albedo','normal','orm']){
      const data=readFileSync(join(assets,card.prefix+'_'+map+'.webp'));
      assert.equal(data.toString('ascii',0,4),'RIFF');
      assert.equal(data.toString('ascii',8,12),'WEBP');
    }
  }
});
test('Missing or malformed optional manifests preserve a usable art fallback',()=>{
  assert.equal(resolveArtwork(original,null,true).cards.get('belline_05').extension,'png');
  assert.equal(resolveArtwork(null,compact,true).cards.get('belline_05').extension,'webp');
  assert.equal(resolveArtwork(null,{version:1,cards:['../outside',null]},true).cards.size,0);
  assert.equal(resolveArtwork({cards:[null,{cardId:'../../nope'}]},null,false).cards.size,0);
});
test('Compact artwork and forest conserve original source files and are under 25% of their transfer size',()=>{
  let full=statSync(join(assets,'env/enchanted_forest_vista.jpg')).size;
  let small=statSync(join(assets,'mobile-art/forest.webp')).size;
  for(const id of compact.cards){
    const entry=original.cards.find(c=>c.cardId===id);
    assert.ok(entry);
    for(const map of ['albedo','normal','orm']){
      full+=statSync(join(assets,'pbr_pilots',entry.maps[map])).size;
      small+=statSync(join(assets,'mobile-art',id+'_'+map+'.webp')).size;
    }
  }
  assert.equal(full,compact.originalBytes);
  assert.equal(small,compact.compactBytes);
  assert.ok(small/full<.25);
});

import {chooseGraphics} from '../src/renderer/GraphicsSupport.ts';
test('renderer selection checks actual adapters and recovers from GPU denial',async()=>{
  assert.equal(await chooseGraphics(async()=>({}),()=>false),'webgpu');
  assert.equal(await chooseGraphics(async()=>null,()=>true),'webgl2');
  assert.equal(await chooseGraphics(async()=>{throw Error('denied')},()=>true),'webgl2');
  assert.equal(await chooseGraphics(async()=>null,()=>false),'cpu');
});

import {launchGraphics} from '../src/renderer/GraphicsSupport.ts';
test('a WebGPU scene failure retries once on WebGL2 and never loops',async()=>{
  const attempts=[];
  await launchGraphics('webgpu',async gl=>{attempts.push(gl);if(!gl)throw Error('GPU')},()=>true);
  assert.deepEqual(attempts,[false,true]);
  await assert.rejects(launchGraphics('webgl2',async()=>{attempts.push(true);throw Error('GL')},()=>true),/GL/);
  assert.deepEqual(attempts,[false,true,true]);
});
