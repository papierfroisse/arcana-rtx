import test from 'node:test';
import assert from 'node:assert/strict';
import {RainBudget,rainOffset,windowRain} from '../src/renderer/WindowRain.ts';
import {MysticAudioEngine} from '../src/audio/MysticAudioEngine.ts';

test('each strip flows down continuously across repeated atlas seams',()=>{
  for(const fast of [true,false]){
    let last=0;
    for(let i=1;i<=3600;i++){
      const now=rainOffset(i/60,fast);
      assert.ok(now>=0&&now<1);
      assert.ok((now-last+1)%1<.007);
      last=now;
    }
  }
  assert.notEqual(rainOffset(1,true),rainOffset(1,false));
});

test('one bounded atlas keeps beads and both moving layers separate',t=>{
  const counts=[0,0,0];
  const ctx={beginPath(){},ellipse(x){counts[Math.floor(x/288)]++},fill(){},fillRect(){},stroke(){},moveTo(){},quadraticCurveTo(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
  const atlas=windowRain();
  assert.equal(atlas.width*atlas.height*4,774144);
  assert.equal(counts[0],480);
  assert.ok(counts[1]>=24&&counts[2]>=22);
});

test('rain drops respect global mute and the independent window switch',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  globalThis.document={hidden:false};
  t.after(()=>delete globalThis.document);
  const sounds=[];
  const node=()=>({connect(n){return n},gain:{setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){}},frequency:{},Q:{}});
  const audio=new MysticAudioEngine();
  audio.noiseBuffer={};audio.ambientGain=node();
  audio.ctx={currentTime:0,state:'running',createGain:node,createBiquadFilter:node,
    createBufferSource(){return {...node(),start(time,offset,duration){sounds.push(duration)}}}};
  audio.setRainSound(true);
  assert.deepEqual(sounds,[.05]);
  audio.setEnabled(false);t.mock.timers.tick(1000);
  assert.equal(sounds.length,1);
  audio.setEnabled(true);
  assert.equal(sounds.length,2);
  audio.setRainSound(false);t.mock.timers.tick(1000);
  assert.equal(sounds.length,2);
  assert.equal(audio.isEnabled(),true);
});

test('rain forgives a missed frame and recovers at the mobile idle cap',()=>{
  const budget=new RainBudget();
  for(const fps of [30,18,30,25])assert.equal(budget.sample(fps),false);
  assert.equal(budget.sample(25),true);
  for(const fps of [60,60,24,...Array(11).fill(30)])assert.equal(budget.sample(fps),true);
  assert.equal(budget.sample(30),false);
});
