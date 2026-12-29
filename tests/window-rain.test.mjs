import test from 'node:test';
import assert from 'node:assert/strict';
import {runnel,windowRain} from '../src/renderer/WindowRain.ts';
import {MysticAudioEngine} from '../src/audio/MysticAudioEngine.ts';

test('drops travel down the pane and wrap only after their tails pass the sill',()=>{
  for(let i=0;i<23;i++){
    let last=runnel(i,0);
    for(let frame=1;frame<300;frame++){
      const d=runnel(i,frame/20);
      assert.ok(d.x>d.r&&d.x<288-d.r);
      if(d.y<last.y)assert.ok(last.y-last.trail>224&&d.y<10);
      last=d;
    }
  }
});

test('one small texture, capped updates, still water for reduced motion',t=>{
  const ctx={beginPath(){},ellipse(){},fill(){},fillRect(){},clearRect(){},drawImage(){},stroke(){},moveTo(){},quadraticCurveTo(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
  const rain=windowRain();
  assert.equal(rain.canvas.width*rain.canvas.height,288*224);
  assert.ok(rain.draw(0,false));
  assert.equal(rain.draw(.04,false),false);
  assert.ok(rain.draw(.051,false));
  assert.ok(rain.draw(2,true));
  assert.equal(rain.draw(20,true),false);
  assert.ok(rain.draw(21,false));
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
