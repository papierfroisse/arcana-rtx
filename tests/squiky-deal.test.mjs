import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cardMetrics,cardSurfaceY,nineSlot,nineDealSlot,stackLayerY,NINE_STACK} from '../src/renderer/TableLayout.ts';
import {SquikyDeal,cardRotationForYaw,cardGripLocal,gripForCard} from '../src/renderer/SquikyDeal.ts';
import {SQUIKY_PERCH} from '../src/renderer/SquikyMotion.ts';

const decks=[[58,98],[66,120],[56,89]];
const center=s=>new THREE.Vector3(s.x,s.y,s.z);
function bounds(s,m){return {
  x:m.width/2*Math.abs(Math.cos(s.yaw))+m.height/2*Math.abs(Math.sin(s.yaw)),
  z:m.width/2*Math.abs(Math.sin(s.yaw))+m.height/2*Math.abs(Math.cos(s.yaw))
}}
test('real dimensions, paper thickness, nonintersecting hand-laid square and semantic deal order',()=>{
  assert.deepEqual(Array.from({length:9},(_,i)=>nineDealSlot(i)),[6,7,8,3,4,5,0,1,2]);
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
      const target=nineSlot(nineDealSlot(i),m);
      const sourceGrip=gripForCard(source,cardRotationForYaw(NINE_STACK.yaw),m.height);
      const targetGrip=gripForCard(center(target),cardRotationForYaw(target.yaw),m.height);
      const plan=new SquikyDeal(root,yaw,sourceGrip,NINE_STACK.yaw,targetGrip,target.yaw,i===8);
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
          const q=cardRotationForYaw(p.yaw);
          const c=tip.clone().sub(cardGripLocal(m.height).applyQuaternion(q));
          assert.ok(gripForCard(c,q,m.height).distanceTo(tip)<1e-8);
          assert.ok(c.y>=cardSurfaceY(m.thickness)-1e-6);
        }
        for(const s of laid){
          const b=bounds(s,m);
          // Root centre plus lateral toe footprint; actual mesh test separately.
          assert.ok(Math.abs(p.root.x-s.x)>b.x+.040||Math.abs(p.root.z-s.z)>b.z+.040,
            'route crosses laid card '+JSON.stringify({mm,i,phase:p.phase,x:p.root.x,z:p.root.z,s}));
        }
      }
      const end=plan.sample(plan.duration);
      assert.ok(end.done&&attached&&placed);root=end.root;yaw=end.yaw;laid.push(target);
    }
    assert.ok(root.distanceTo(new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z))<1e-8);
    assert.ok(total<85,'nine deals must not be excessively long: '+total);
  }
});
