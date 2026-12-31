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
  const ctx={currentTime:0,state:'running',createGain:node,createBiquadFilter:node,
    createBufferSource(){return {...node(),start(time,offset,duration){sounds.push({loop:this.loop,duration});}};}};
  const audio=new MysticAudioEngine();
  audio.ctx=ctx;audio.noiseBuffer={};
  audio.startSubtleAmbience(ctx);
  assert.equal(sounds.length,0);
  t.mock.timers.tick(400);
  assert.equal(sounds.length,1);
  assert.ok(!sounds[0].loop&&sounds[0].duration<=.06);
});

test('nothing piles up before the first tap, nor while the game is out of sight',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const touch={hasBeenActive:false,isActive:false},nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{userActivation:touch}});
  globalThis.document={hidden:false};
  let started=0,made=0;const calls=[];
  const node=()=>({connect(n){return n??node()},gain:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}},frequency:{},Q:{}});
  globalThis.window={AudioContext:class{
    constructor(){made++;this.state='running';this.currentTime=0;this.sampleRate=100;}
    createGain(){return node()} createBiquadFilter(){return node()}
    createBuffer(){return {getChannelData:()=>new Float32Array(120)}}
    createBufferSource(){return {...node(),start(){started++}}}
    resume(){calls.push('resume');return Promise.resolve()} suspend(){calls.push('suspend');this.state='suspended';return Promise.resolve()}
  }};
  t.after(()=>{delete globalThis.window;delete globalThis.document;Object.defineProperty(globalThis,'navigator',nav);});
  const audio=new MysticAudioEngine();
  audio.loadBird=()=>{};
  audio.setRainSound(true);
  for(let i=0;i<20;i++){audio.playContact('foot',[0,0,0]);t.mock.timers.tick(1000);}
  assert.deepEqual([made,started],[0,0]);
  // The first tap opens the sound: the fire and the rain start by themselves.
  touch.hasBeenActive=touch.isActive=true;audio.wake();
  for(let i=0;i<20;i++)t.mock.timers.tick(100);
  assert.equal(made,1);assert.ok(started>3);
  touch.isActive=false;document.hidden=true;audio.setAway(true);
  const before=started;
  for(let i=0;i<20;i++){audio.playContact('foot',[0,0,0]);t.mock.timers.tick(1000);}
  assert.equal(started,before);
  document.hidden=false;audio.setAway(false);
  assert.deepEqual(calls,['suspend','resume']);
});
