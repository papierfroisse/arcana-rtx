import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {nextTake,takeUrls,throatPulse,WING_URL} from '../src/audio/SquikyCall.ts';

test('every bird file is shipped, and the throat follows the take that plays',()=>{
  for(const url of [...takeUrls.song,...takeUrls.calm,WING_URL])assert.ok(existsSync(new URL('../assets'+url,import.meta.url)),url);
  for(const mood of ['song','calm']){
    const all=takeUrls[mood].map(()=>true);
    let last=-1;
    for(let n=0;n<40;n++){
      const take=nextTake(mood,all);
      assert.notEqual(take,last);last=take;
      const curve=Array.from({length:280},(_,i)=>throatPulse(i*.005));
      assert.ok(Math.max(...curve)>.9&&curve.every(v=>v>=0&&v<=1));
      assert.equal(throatPulse(-.2),0);assert.equal(throatPulse(1.4),0);
      // Her rolled « rrrr »: at least three separate beats of the throat.
      if(mood==='song')assert.ok(curve.filter((v,i)=>v>.45&&v>curve[i-1]&&v>=curve[i+1]).length>=3,'prise '+take);
    }
    // Only one file ready: it plays again rather than falling silent.
    const only=takeUrls[mood].map((_,i)=>i===2);
    assert.equal(nextTake(mood,only),2);assert.equal(nextTake(mood,only),2);
  }
  assert.equal(nextTake('song',takeUrls.song.map(()=>false)),-1);
  assert.ok(throatPulse(.12)>.9);
});

import {MysticAudioEngine} from '../src/audio/MysticAudioEngine.ts';

test('the hearth only plays short wood pops, with no looping wind',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const sounds=[];
  const node=()=>({connect(){},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},frequency:{},Q:{}});
  const ctx={currentTime:0,createGain:node,createBiquadFilter:node,
    createBufferSource(){return {...node(),start(time,offset,duration){sounds.push({loop:this.loop,duration});}};}};
  const audio=new MysticAudioEngine();
  audio.ctx=ctx;audio.noiseBuffer={};
  audio.startSubtleAmbience(ctx);
  assert.equal(sounds.length,0);
  t.mock.timers.tick(400);
  assert.equal(sounds.length,1);
  assert.ok(!sounds[0].loop&&sounds[0].duration<=.06);
});
