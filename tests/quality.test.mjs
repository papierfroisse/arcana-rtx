import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameBudget,effectsFor,pixelRatio} from '../src/renderer/QualityPolicy.ts';
import {MysticSceneEngine} from '../src/renderer/MysticSceneEngine.ts';
import {Scene,PerspectiveCamera} from 'three/webgpu';

test('mobile avoids MRT, caps both orientations, and reserves desktop reflections for WebGPU',()=>{
  assert.equal(effectsFor('ultra',false,true),'cinema');
  assert.equal(effectsFor('ultra',true,true),'bloom');
  assert.equal(effectsFor('ultra',false,false),'direct');
  for(const [w,h] of [[390,844],[844,390],[900,1440],[3840,2160]]){
    assert.ok(pixelRatio('balanced',true,w,h,4)**2*w*h<=900001);
    assert.ok(pixelRatio('ultra',false,w,h,2)**2*w*h<=3600001);
  }
});
test('resolution changes only after sustained pressure or sustained headroom',()=>{
  const b=new FrameBudget();
  for(let i=0;i<3;i++)assert.equal(b.sample(18),false);
  assert.equal(b.sample(18),true);
  assert.equal(b.scale,.9);
  // Unplayable: two readings are enough, down to a firm floor.
  const bad=new FrameBudget();
  assert.equal(bad.sample(9),false);assert.equal(bad.sample(9),true);assert.equal(bad.scale,.8);
  for(let i=0;i<20;i++)bad.sample(9);
  assert.equal(bad.scale,.6);
  for(let i=0;i<11;i++)assert.equal(b.sample(55),false);
  assert.equal(b.sample(55),true);
  assert.equal(b.scale,1);
});
test('a failed effect restores the same 3D scene, reports actual quality, and frees every pass',()=>{
  const state={dataset:{},clientWidth:800,clientHeight:600};
  const calls=[];
  const engine=new MysticSceneEngine(state,{}, {onQuality:q=>calls.push(q)});
  const scene=engine.scene=new Scene();
  engine.camera=new PerspectiveCamera();
  let direct=0,disposed=0;
  const r=engine.renderer={
    xr:{enabled:true},toneMapping:6,outputColorSpace:'srgb',domElement:{width:800,height:600},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    getRenderObjectFunction:()=>null,getPixelRatio:()=>1,getMRT:()=>null,getClearColor:x=>x,
    getClearAlpha:()=>1,getScissorTest:()=>false,setPixelRatio(){},setRenderTarget(){},
    setRenderObjectFunction(){},setMRT(){},setClearColor(){},setScissorTest(){},
    render(s){assert.equal(s,scene);direct++}
  };
  globalThis.window={devicePixelRatio:1};
  try{
    engine.postProcessing={render(){r.xr.enabled=false;r.toneMapping=0;scene.background='bad';throw Error('test effect')}};
    engine.resources=[1,2,3].map(()=>({dispose(){disposed++}}));
    engine.renderFrame();
    assert.equal(direct,1);assert.equal(disposed,3);
    assert.equal(scene.background,null);assert.equal(r.toneMapping,6);assert.ok(r.xr.enabled);
    engine.publishQuality();assert.equal(calls.at(-1),'performance');
    assert.equal(state.dataset.effects,'direct');
    engine.renderFrame();assert.equal(direct,2);
    r.render=()=>{throw Error('device lost')};
    assert.throws(()=>engine.renderFrame(),/device lost/);
  }finally{delete globalThis.window}
});

import {summarizeFrames} from '../src/renderer/QualityPolicy.ts';
test('the 30 second report counts stalls and uses a nearest-rank p95',()=>{
  assert.equal(summarizeFrames([]),null);
  assert.deepEqual(summarizeFrames([130,50,...Array(18).fill(20)]),{fps:37,p95:50,stalls:1});
  assert.ok(pixelRatio('ultra',false,1280,720,1)>pixelRatio('balanced',false,1280,720,1));
});
