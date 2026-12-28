import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {sweepWings,SWEEP_BEAT,SWEEP_TIME,SquikyMotion} from '../src/renderer/SquikyMotion.ts';
import {gustDelay,sampleCardReveal} from '../src/renderer/CardReveal.ts';
import {cardMetrics,cardSurfaceY} from '../src/renderer/TableLayout.ts';
import {cardRotationForYaw} from '../src/renderer/SquikyDeal.ts';

test('her wings rise, beat once hard, once lightly, and end folded',()=>{
  assert.ok(sweepWings(.34)>.99);
  assert.ok(sweepWings(SWEEP_BEAT+.02)<.2);
  assert.ok(sweepWings(.66)>.6&&sweepWings(.66)<.7);
  assert.equal(sweepWings(SWEEP_TIME),0);
  for(let s=0;s<SWEEP_TIME;s+=.005)assert.ok(Math.abs(sweepWings(s+.005)-sweepWings(s))<.12,'saut à '+s);
  const motion=new SquikyMotion(()=>.5),viewer={x:0,y:.4,z:.6};
  let widest=0;
  motion.sweep();
  for(let i=0;i<90;i++){const p=motion.update(1/60,viewer,null);widest=Math.max(widest,p.wingOpen);}
  assert.ok(widest>.99);
  assert.equal(motion.update(1/60,viewer,null).wingOpen,0);
  // The first cards lift while the wings are still out: they must not vanish.
  motion.sweep();
  for(let i=0;i<30;i++)motion.update(1/60,viewer,null);
  motion.watchFlip({x:0,y:0,z:0},.6);
  assert.ok(motion.update(1/60,viewer,null).wingOpen>.99);
});
test('the air reaches the near cards first, and the paper never cuts the cloth',()=>{
  const bird={x:-.134,z:-.326};
  assert.ok(gustDelay({x:0,z:0},bird)<gustDelay({x:0,z:.2},bird)&&gustDelay({x:2,z:2},bird)<=.5);
  const m=cardMetrics([58,98]),position=new THREE.Vector3(0,cardSurfaceY(m.thickness),0);
  const origin={position,rotation:cardRotationForYaw(0)},target={position,rotation:new THREE.Quaternion()};
  let top=0;
  for(let t=0;t<=1;t+=.02){
    const calm=sampleCardReveal(origin,target,m,1,t),gust=sampleCardReveal(origin,target,m,1,t,true);
    assert.ok(gust.position.y>=calm.position.y-1e-9);top=Math.max(top,gust.position.y);
  }
  assert.ok(top>.07);
  assert.ok(sampleCardReveal(origin,target,m,1,1,true).position.distanceTo(position)<1e-9);
});
