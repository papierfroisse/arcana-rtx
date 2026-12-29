import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const js=readFileSync(new URL('../tools/phone-bench.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0];

async function simulate(backend,interrupt=false){
  let now=0,mixes=0,start=0;
  const elements={'#go':{},'#save':{style:{}},'#result':{}};
  const frame={clientWidth:360,clientHeight:740,remove(){},set src(v){queueMicrotask(()=>this.onload())},
    contentDocument:{querySelector(s){
      if(s==='#viewport')return {dataset:{renderBackend:backend,quality:'balanced'}};
      if(s==='#frame-result')return {textContent:now-start>=30000?'30 FPS en moyenne · 95 % des images en 35 ms ou moins · pauses > 100 ms : 2':'En cours'};
      return {getClientRects:()=>[1],click(){
        if(s==='#measure-frames')start=now;
        if(s==='#btn-ritual-shuffle'){mixes++;if(interrupt)frame.clientWidth=740}
      }};
    }}};
  const document={querySelector:s=>elements[s],createElement:()=>frame,body:{append(){}},addEventListener(){}};
  runInNewContext(js,{document,URL:{createObjectURL:()=>''},Blob,devicePixelRatio:2,
    fetch:async()=>({json:()=>({buildId:'demo'})}),matchMedia:()=>({matches:false}),
    performance:{now:()=>now},setTimeout(fn,ms){if(ms<60000){now+=ms;fn()}},clearTimeout(){}});
  await elements['#go'].onclick();
  return {mixes,...JSON.parse(elements['#result'].textContent)};
}
test('phone harness schedules six timed runs and retains measured data',async()=>{
  const result=await simulate('WebGL2');
  assert.equal(result.error,undefined);
  assert.equal(result.mixes,36);
  assert.deepEqual(result.runs.map(r=>r.mode),['dry','quiet','quiet','dry','dry','quiet']);
  for(const r of result.runs){
    assert.deepEqual(r.timings,[0,5000,10000,15000,20000,25000]);
    assert.deepEqual([r.fps,r.p95ms,r.stalls],[30,35,2]);
  }
});
test('phone harness rejects fallback and rotation',async()=>{
  assert.match((await simulate('DOM')).error,/3D indisponible/);
  assert.match((await simulate('WebGPU',true)).error,/interrompue/);
});
