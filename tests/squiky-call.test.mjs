import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {nextTake,takeUrls,throatPulse} from '../src/audio/SquikyCall.ts';

test('every coo file is shipped, and the throat follows the take that plays',()=>{
  for(const url of takeUrls)assert.ok(existsSync(new URL('../assets'+url,import.meta.url)),url);
  assert.equal(nextTake(takeUrls.map(()=>false)),-1);
  assert.ok(throatPulse(.12)>.9);
  let last=-1;
  for(let n=0;n<40;n++){
    const take=nextTake(takeUrls.map(()=>true));
    assert.notEqual(take,last);last=take;
    const curve=Array.from({length:130},(_,i)=>throatPulse(i*.01));
    assert.ok(Math.max(...curve)>.9&&curve.every(v=>v>=0&&v<=1));
    assert.equal(throatPulse(-.2),0);assert.equal(throatPulse(1.3),0);
  }
  // Only one file ready: it plays again rather than falling silent.
  const only=takeUrls.map((_,i)=>i===2);
  assert.equal(nextTake(only),2);assert.equal(nextTake(only),2);
  nextTake(takeUrls.map(()=>false));
});
