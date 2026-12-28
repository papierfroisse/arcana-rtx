import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cardMetrics,cardSurfaceY,nineSlot,dealFootLift,stackLayerY,NINE_STACK} from '../src/renderer/TableLayout.ts';
import {SquikyDeal,cardRotationForYaw,cardGripLocal,gripForCard} from '../src/renderer/SquikyDeal.ts';
import {SQUIKY_PERCH} from '../src/renderer/SquikyMotion.ts';

const decks=[[58,98],[66,120],[56,89]];
const CLOTH_FLOOR=cardSurfaceY(.00035)-.000175-1e-6;
const center=s=>new THREE.Vector3(s.x,s.y,s.z);
function bounds(s,m){return {
  x:m.width/2*Math.abs(Math.cos(s.yaw))+m.height/2*Math.abs(Math.sin(s.yaw)),
  z:m.width/2*Math.abs(Math.sin(s.yaw))+m.height/2*Math.abs(Math.cos(s.yaw))
}}
test('real dimensions, paper thickness, nonintersecting hand-laid square and semantic deal order',()=>{
  for(const mm of decks){
    const m=cardMetrics(mm);
    assert.equal(m.width,mm[0]/1000);assert.equal(m.height,mm[1]/1000);
    assert.ok(stackLayerY(52,m.thickness)-cardSurfaceY(m.thickness)<.021);
    const slots=Array.from({length:9},(_,i)=>nineSlot(i,m));
    for(let i=0;i<9;i++)for(let j=i+1;j<9;j++){
      const a=slots[i],b=slots[j],aa=bounds(a,m),bb=bounds(b,m);
      assert.ok(Math.abs(a.x-b.x)>aa.x+bb.x||Math.abs(a.z-b.z)>aa.z+bb.z,'card corners overlap');
    }
  }
});
test('all nine guided deals are sequential, grip is exact at pickup and placement; finish at perch',()=>{
  for(const mm of decks){
    const m=cardMetrics(mm);
    let root=new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z),yaw=SQUIKY_PERCH.yaw;
    let total=0;
    const laid=[];
    for(let i=0;i<9;i++){
      const source=new THREE.Vector3(NINE_STACK.x,stackLayerY(52-i,m.thickness),NINE_STACK.z);
      const target=nineSlot(i,m);
      const sourceGrip=gripForCard(source,cardRotationForYaw(NINE_STACK.yaw),m.height);
      const targetGrip=gripForCard(center(target),cardRotationForYaw(target.yaw),m.height);
      const plan=new SquikyDeal(root,yaw,sourceGrip,NINE_STACK.yaw,targetGrip,target.yaw,i===8,m.height,dealFootLift(i));
      total+=plan.duration;
      let attached=false,placed=false;
      for(let t=0;t<=plan.duration+.005;t+=.005){
        const p=plan.sample(t);
        const tip=p.root.clone().add(new THREE.Vector3(Math.sin(p.yaw)*p.forward,p.gripY-p.root.y,Math.cos(p.yaw)*p.forward));
        assert.ok(Number.isFinite(tip.x+tip.y+tip.z));
        if(p.attached&&!attached){
          assert.ok(tip.distanceTo(sourceGrip)<.00015,'grip pickup mismatch');attached=true;
        }
        if(p.placed&&!placed){
          assert.ok(attached);assert.ok(tip.distanceTo(targetGrip)<.00015,'grip release mismatch');placed=true;
        }
        if(p.attached){
          assert.ok(!placed);
          const q=cardRotationForYaw(p.yaw,p.cardPitch??0);
          const c=tip.clone().sub(cardGripLocal(m.height).applyQuaternion(q));
          assert.ok(gripForCard(c,q,m.height).distanceTo(tip)<1e-8);
          assert.ok(c.y>=cardSurfaceY(m.thickness)-1e-6);
          const corners=[-1,1].flatMap(x=>[-1,1].map(z=>new THREE.Vector3(x*m.width/2,-m.thickness/2,z*m.height/2).applyQuaternion(q).add(c)));
          assert.ok(Math.min(...corners.map(v=>v.y))>=CLOTH_FLOOR,'paper penetrates table during carry');
        }
        for(const s of laid){
          // Reading order means walking on laid cards: no toe may sink
          // through their paper. Checked in each card's own coordinates.
          for(const foot of p.feet??[]){
            if(foot.position.y>.002+.056*SQUIKY_PERCH.scale+.004)continue;
            for(const [a,length] of [[-.62,.0285],[0,.0335],[.62,.0285],[Math.PI-.3,.0225]]){
              for(const fraction of [0,.5,1]){
                const toe=foot.position.clone().add(new THREE.Vector3(Math.sin(foot.yaw+a),0,Math.cos(foot.yaw+a)).multiplyScalar(length*fraction*SQUIKY_PERCH.scale));
                const local=toe.sub(center(s)).applyAxisAngle(new THREE.Vector3(0,1,0),-s.yaw);
                const sole=foot.position.y-.056*SQUIKY_PERCH.scale,paper=s.y+m.thickness/2;
                assert.ok(Math.abs(local.x)>m.width*.5||Math.abs(local.z)>m.height*.5||sole>=paper-.00012,
                  'toe sinks into laid card '+(sole-paper)+JSON.stringify({mm,i,phase:p.phase,s}));
              }
            }
          }
        }
      }
      const end=plan.sample(plan.duration);
      assert.ok(end.done&&attached&&placed);root=end.root;yaw=end.yaw;laid.push(target);
    }
    assert.ok(root.distanceTo(new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z))<1e-8);
    assert.ok(total<55,'nine deals must not be excessively long: '+total);
  }
});

test('footfall anchors lock throughout stance, even while pivoting in place',async()=>{
  const {sampleGait,restFoot}=await import('../src/renderer/SquikyGait.ts');
  for(const [to,turn] of [
    [new THREE.Vector3(.26,.002,.10),0],
    [new THREE.Vector3(.0,.002,0),Math.PI*.78],
    [new THREE.Vector3(.15,.002,.04),-.9],
  ]){
    const from={root:new THREE.Vector3(0,.002,0),yaw:0};
    const end={root:to,yaw:turn};
    const start=sampleGait(from,end,0),last=sampleGait(from,end,1);
    let previous=start,steps=0;
    for(let i=1;i<=2000;i++){
      const sample=sampleGait(from,end,i/2000);
      assert.ok(sample.feet.some(f=>f.planted),'both feet airborne');
      for(let f=0;f<2;f++){
        const a=previous.feet[f],b=sample.feet[f];
        if(a.planted&&b.planted){
          assert.ok(a.position.distanceTo(b.position)<1e-9,'stance slid');
          assert.ok(Math.abs(Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw)))<1e-9,'stance rotated');
        }
        if(!a.planted&&b.planted)steps++;
        if(b.planted)assert.ok(Math.abs(b.position.y-(.002+.056*SQUIKY_PERCH.scale))<1e-10);
      }
      previous=sample;
    }
    assert.ok(steps>=2);
    for(let f=0;f<2;f++){
      assert.ok(start.feet[f].position.distanceTo(restFoot(from,f).position)<1e-10);
      assert.ok(last.feet[f].position.distanceTo(restFoot(end,f).position)<1e-10);
    }
  }
});

test('bill closes before pickup; peel and deposit hold the opposite edge fixed for every deck',()=>{
  for(const mm of decks){
    const m=cardMetrics(mm);
    const origin=new THREE.Vector3(NINE_STACK.x,stackLayerY(40,m.thickness),NINE_STACK.z);
    const slot=nineSlot(8,m),dest=center(slot);
    const sr=cardRotationForYaw(NINE_STACK.yaw),dr=cardRotationForYaw(slot.yaw);
    const a=gripForCard(origin,sr,m.height),b=gripForCard(dest,dr,m.height);
    const plan=new SquikyDeal(center(SQUIKY_PERCH),SQUIKY_PERCH.yaw,a,NINE_STACK.yaw,b,slot.yaw,false,m.height);
    let sawPeel=false,sawSettle=false,sawInspect=false,sawCheck=false;
    const edge=(g,q)=>new THREE.Vector3(0,0,m.height*.5).applyQuaternion(q).add(g);
    const farSource=edge(origin,sr),farDest=edge(dest,dr);
    for(let t=0;t<=plan.duration;t+=.002){
      const p=plan.sample(t);
      if(p.phase==='grasp')assert.ok(!p.attached,'paper stays on pile while mandible closes');
      if(p.phase==='inspect'){sawInspect=true;assert.ok(!p.attached);}
      if(p.phase==='check'){sawCheck=true;assert.ok(p.placed&&!p.attached);}
      if(p.phase==='peel'||p.phase==='settle'){
        assert.equal(p.jaw,0);
        const tip=p.root.clone().add(new THREE.Vector3(Math.sin(p.yaw)*p.forward,p.gripY-p.root.y,Math.cos(p.yaw)*p.forward));
        const q=cardRotationForYaw(p.yaw,p.cardPitch);
        const c=tip.clone().sub(cardGripLocal(m.height).applyQuaternion(q));
        const far=edge(c,q);
        if(p.phase==='peel'){
          sawPeel=true;assert.ok(far.distanceTo(farSource)<1e-8,'far edge moved on pile');
        }else{
          sawSettle=true;assert.ok(far.distanceTo(farDest)<1e-8,'far edge moved on linen');
        }
      }
      if(p.attached){assert.equal(p.lookYaw,0);assert.equal(p.lookRoll,0);}
    }
    assert.ok(sawPeel&&sawSettle&&sawInspect&&sawCheck);
  }
});

test('each crossing is one continuous walk: no stop on the way, no snap of the body',()=>{
  const m=cardMetrics([58,98]);
  let root=center(SQUIKY_PERCH),yaw=SQUIKY_PERCH.yaw;
  for(let i=0;i<9;i++){
    const source=new THREE.Vector3(NINE_STACK.x,stackLayerY(52-i,m.thickness),NINE_STACK.z),slot=nineSlot(i,m);
    const plan=new SquikyDeal(root,yaw,gripForCard(source,cardRotationForYaw(NINE_STACK.yaw),m.height),NINE_STACK.yaw,
      gripForCard(center(slot),cardRotationForYaw(slot.yaw),m.height),slot.yaw,i===8,m.height,dealFootLift(i));
    let previous=plan.sample(0),phase='',age=0,runs=new Map();
    for(let t=1/120;t<=plan.duration;t+=1/120){
      const p=plan.sample(t);
      if(p.phase!==phase){phase=p.phase;age=0}else age+=1/120;
      const speed=p.root.distanceTo(previous.root)*120,spin=Math.abs(p.yaw-previous.yaw)*120;
      assert.ok(speed<.75&&spin<7.5,JSON.stringify({i,phase,speed,spin}));
      if(phase==='approach'||phase==='carry'||phase==='recover'){
        const list=runs.get(phase)??[];list.push(speed+spin*.05);runs.set(phase,list);
      }
      previous=p;
    }
    for(const [name,list] of runs){
      const middle=list.slice(18,-18);
      assert.ok(middle.every(v=>v>.10),name+' stops on the way '+Math.min(...middle));
    }
    root=previous.root;yaw=previous.yaw;
    const end=plan.sample(plan.duration);root=end.root;yaw=end.yaw;
  }
});

import {MysticSceneEngine} from '../src/renderer/MysticSceneEngine.ts';
import {SquikyHome} from '../src/renderer/SquikyDeal.ts';
import {tablePlan} from '../src/renderer/TableLayout.ts';

test('foot audio follows each landing once on approach, carry and return across all decks',()=>{
  const heard=[];
  const engine=new MysticSceneEngine({}, {playContact:(kind,pos)=>heard.push([kind,pos])}, {});
  engine.whitePigeon={root:{visible:true}};
  for(const mm of decks)for(const portrait of [true,false])for(const fps of [20,30,60]){
    const m=cardMetrics(mm),table=tablePlan('box_of_nine',m,portrait);
    const pile=table.stack,target=table.slots[4];
    const start=new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
    const source=new THREE.Vector3(pile.x,stackLayerY(25,m.thickness),pile.z);
    const plan=new SquikyDeal(start,SQUIKY_PERCH.yaw,
      gripForCard(source,cardRotationForYaw(pile.yaw),m.height),pile.yaw,
      gripForCard(center(target),cardRotationForYaw(target.yaw),m.height),target.yaw,
      true,m.height,table.footLift(4),table.lane);
    const state={raised:0},phases=new Set();
    let previous;
    for(let i=0;i<=Math.ceil(plan.duration*fps);i++){
      const pose=plan.sample(i/fps);
      const expected=pose.feet.filter((foot,j)=>foot.planted&&previous?.feet[j].planted===false)
        .map(foot=>['foot',foot.position.toArray()]);
      if(expected.length)phases.add(previous.phase);
      engine.footfalls(state,pose);
      engine.footfalls(state,pose);
      assert.deepEqual(heard.splice(0),expected);
      previous=pose;
    }
    for(const phase of ['approach','carry','recover'])assert.ok(phases.has(phase),mm+' '+fps+' '+phase);
    assert.equal(state.raised,0);
  }
});

test('returning off camera or skipping a walk does not leave a phantom step',()=>{
  const heard=[];
  const engine=new MysticSceneEngine({}, {playContact:k=>heard.push(k)}, {});
  engine.whitePigeon={root:{visible:false}};
  const home=new SquikyHome(new THREE.Vector3(0,.002,0),0);
  const state={raised:0};
  for(let t=0;t<home.duration;t+=.025)engine.footfalls(state,home.sample(t));
  engine.whitePigeon.root.visible=true;
  engine.footfalls({raised:0},home.sample(home.duration));
  assert.deepEqual(heard,[]);
  for(let t=0;t<home.duration;t+=.025)engine.footfalls(state,home.sample(t));
  assert.ok(heard.length>0&&heard.every(k=>k==='foot'));
});
