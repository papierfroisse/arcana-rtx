import {WingRig} from '../src/renderer/WingRig.ts';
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

test('the folded feathers themselves unfold for the beat, then lie back exactly as before',()=>{
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>null})};
  try{
    const quill=(root,axis,open,first)=>({first,count:3,root,axis,face:new THREE.Vector3(1,0,0),hand:1,open});
    const geometry=new THREE.BufferGeometry();
    const rest=[.01,.01,-.03, .01,.01,-.06, .01,.01,-.10];
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(rest,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));
    const group=new THREE.Group(),arm=new THREE.Group(),vanes=new THREE.Mesh(geometry);
    group.position.set(.0405,.066,.003);group.add(arm,vanes);
    const rig=new WingRig(1,group,vanes,arm,[quill(new THREE.Vector3(.01,.01,-.03),new THREE.Vector3(0,0,-1),{x:.08,y:0,z:.016,angle:0,length:1.6,width:1.3},0)]);
    const p=geometry.attributes.position,before=Array.from(p.array),tips=[];
    for(let i=0;i<=20;i++){rig.pose(i/20,.4,.4);tips.push(new THREE.Vector3().fromBufferAttribute(p,2));}
    assert.ok(tips.at(-1).x>.12,'the same primary now reaches out along the span');
    for(let i=1;i<tips.length;i++)assert.ok(tips[i].distanceTo(tips[i-1])<.03,'it slides, it never jumps');
    // Its light must follow the flat open vane, not the curve it had when folded.
    const tilted=new THREE.Group(),bowed=geometry.clone(),vane=new THREE.Mesh(bowed);tilted.position.copy(group.position);
    bowed.setAttribute('position',new THREE.Float32BufferAttribute(rest,3));
    bowed.setAttribute('normal',new THREE.Float32BufferAttribute([.6,.8,0,.6,.8,0,.6,.8,0],3));
    new WingRig(1,tilted,vane,new THREE.Group(),[quill(new THREE.Vector3(.01,.01,-.03),new THREE.Vector3(0,0,-1),{x:.08,y:0,z:.016,angle:0,length:1.6,width:1.3},0)]).pose(1,.4,.4);
    const flat=new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal,0),lit=new THREE.Vector3().fromBufferAttribute(bowed.attributes.normal,0);
    assert.ok(Math.abs(lit.length()-1)<1e-5&&lit.dot(flat)>.97,'normal '+lit.dot(flat));
    rig.pose(0,0);
    assert.deepEqual(Array.from(p.array),before);
    assert.deepEqual(arm.scale.toArray(),[1,1,1]);
  }finally{delete globalThis.document}
});

test('left alone she stretches one wing at a time, sometimes shakes with both ajar, and folds without a jump',()=>{
  const motion=new SquikyMotion(()=>.5),viewer={x:.36,y:.34,z:.7},sides=new Set();
  let ajar=0,open=0,stretch=0;
  for(let i=0;i<60*75;i++){
    const p=motion.update(1/60,viewer,null);
    assert.ok(Math.abs(p.stretch-stretch)<.06&&Math.abs(p.wingOpen-open)<.13);
    stretch=p.stretch;open=p.wingOpen;ajar=Math.max(ajar,p.leftWing);
    if(Math.abs(stretch)>.99)sides.add(Math.sign(stretch));
    assert.ok(open===0||stretch===0,'one gesture at a time');
  }
  assert.equal(sides.size,2);
  assert.ok(ajar>.45&&ajar<.7);
});

test('a moving card folds a stretched or flapping wing at once, and reduced motion keeps them closed',()=>{
  const viewer={x:.36,y:.34,z:.7},card={x:.1,y:.003,z:.06};
  const motion=new SquikyMotion(()=>.5);
  for(let i=0;i<60*60&&Math.abs(motion.pose.stretch)<.9;i++)motion.update(1/60,viewer,null);
  assert.ok(Math.abs(motion.pose.stretch)>=.9);
  for(let i=0;i<30;i++)motion.update(1/60,viewer,card);
  assert.equal(Math.abs(motion.pose.stretch),0);
  motion.joy();
  for(let i=0;i<24;i++)motion.update(1/60,viewer,null);
  assert.ok(motion.pose.wingOpen>.99);
  motion.watchFlip(card,.6);
  for(let i=0;i<30;i++)motion.update(1/60,viewer,card);
  assert.equal(motion.pose.wingOpen,0);
  const calm=new SquikyMotion(()=>.5);calm.joy();
  for(let i=0;i<60*40;i++){const p=calm.update(1/60,viewer,null,undefined,'live',true);assert.equal(p.wingOpen+Math.abs(p.stretch),0);}
});

import {MysticSceneEngine} from '../src/renderer/MysticSceneEngine.ts';

test('repeated taps do not restart a gust or interrupt it with a beak turn',()=>{
  const engine=new MysticSceneEngine({}, {}, {});
  engine.readingStageMode='reveal';
  const card={state:'placed',slotIndex:0,revealed:false};
  engine.cards=[card];
  const sweep=engine.gust={time:.45,todo:[{card,at:1}]};
  engine.revealAllPlaced();
  assert.equal(engine.gust,sweep);
  assert.equal(engine.revealNextPlacedCard(),false);
  engine.revealCard(card);
  assert.equal(card.revealed,false);
});

test('both recorded peaks coincide with the wing beats within one frame',()=>{
  for(const fps of [24,30,60]){
    let now=0,start=0;
    const peaks=[];
    const engine=new MysticSceneEngine({}, {playWingClap:(_pos,delay)=>peaks.push(now+delay+.058)}, {});
    engine.whitePigeon={triggerSweep(){start=now;},getBillGrip:()=>new THREE.Vector3()};
    engine.gust={time:0,todo:[]};
    for(let i=1;i<=2*fps;i++){now=i/fps;engine.advanceGust(1/fps);}
    assert.equal(peaks.length,2);
    peaks.forEach((peak,i)=>assert.ok(Math.abs(peak-start-SWEEP_BEAT-i*.32)<=1/fps+1e-8));
  }
});

test('table candle catches both beats, falls back and settles on the animation clock',()=>{
  const engine=new MysticSceneEngine({}, {}, {});
  for(const fps of [20,30,60]){
    const gust=engine.gust={time:0,todo:[]};
    let first=0,second=0,rebound=0;
    for(let i=1;i<=2*fps;i++){
      const wind=engine.candleWind(1/fps);
      gust.time=i/fps;
      const age=gust.time-.42-SWEEP_BEAT;
      if(age<=.045||age>=.96)assert.equal(wind,0);
      if(age<.32)first=Math.max(first,wind);
      else second=Math.max(second,wind);
      rebound=Math.min(rebound,wind);
    }
    assert.ok(first>.88&&first<=1);
    assert.ok(second>.3&&second<.55);
    assert.ok(rebound<-.03);
  }
  engine.gust=undefined;
  assert.equal(engine.candleWind(.05),0);
});
