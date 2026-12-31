import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {sampleCardReveal,cardSupportHeight} from '../src/renderer/CardReveal.ts';
import {cardMetrics,cardSurfaceY,nineSlot} from '../src/renderer/TableLayout.ts';
import {cardRotationForYaw} from '../src/renderer/SquikyDeal.ts';

test('turns the actual card without penetrating the cloth, at any scale',()=>{
  for(const mm of [[58,98],[66,120],[56,89]])for(const scale of [.56,1,1.18]){
    const m=cardMetrics(mm);
    for(const yaw of [-.024,.22,0]){
      const target={position:new THREE.Vector3(.08,cardSurfaceY(m.thickness*scale),.05),
        rotation:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0))};
      const origin={position:target.position.clone(),rotation:cardRotationForYaw(yaw)};
      const cloth=target.position.y-m.thickness*scale/2;
      let previous=sampleCardReveal(origin,target,m,scale,0),peak=0;
      assert.ok(previous.position.distanceTo(origin.position)<1e-9);
      assert.ok(previous.rotation.angleTo(origin.rotation)<1e-7);
      for(let i=1;i<=200;i++){
        const p=sampleCardReveal(origin,target,m,scale,i/200);
        assert.ok(p.position.distanceTo(previous.position)<.004,'no positional jump');
        assert.ok(p.rotation.angleTo(previous.rotation)<.04,'no rotational jump');
        for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
          const local=new THREE.Vector3(x*m.width*scale/2,y*m.thickness*scale/2,z*m.height*scale/2);
          const world=local.applyQuaternion(p.rotation).add(p.position);
          assert.ok(world.y>=cloth-1e-8,'card corner through table');
        }
        assert.ok(p.position.y>=cloth+cardSupportHeight(p.rotation,m,scale)+p.bend*scale-1e-8,'flex clearance');
        peak=Math.max(peak,p.position.y);previous=p;
      }
      assert.ok(peak>.022*scale);
      assert.ok(previous.done&&previous.bend===0&&previous.position.equals(target.position));
      assert.ok(previous.rotation.angleTo(target.rotation)<1e-7);
    }
  }
});

test('from its current hovered transform, reveal has exact endpoints and stays in the nine-card footprint',()=>{
  const m=cardMetrics([58,98]),slot=nineSlot(3,m);
  const target={position:new THREE.Vector3(slot.x,slot.y,slot.z),rotation:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,slot.yaw,0))};
  const origin={position:target.position.clone().add(new THREE.Vector3(0,.008,0)),rotation:cardRotationForYaw(slot.yaw)};
  const invYaw=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-slot.yaw);
  for(let i=0;i<=100;i++){
    const p=sampleCardReveal(origin,target,m,1,i/100);
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
      const v=new THREE.Vector3(x*m.width/2,y*m.thickness/2,z*m.height/2).applyQuaternion(p.rotation).add(p.position).sub(target.position).applyQuaternion(invYaw);
      assert.ok(Math.abs(v.x)<=m.width/2+.0002&&Math.abs(v.z)<=m.height/2+.0002);
    }
  }
  assert.ok(sampleCardReveal(origin,target,m,1,0).position.distanceTo(origin.position)<1e-9);
});

test('real scene lifecycle reserves once, publishes only on landing, batches reactions and ignores stale cards',async()=>{
  const {MysticSceneEngine}=await import('../src/renderer/MysticSceneEngine.ts');
  const engine=Object.create(MysticSceneEngine.prototype);
  const position=new THREE.Vector3(0,cardSurfaceY(.00035),0);
  const makeCard=(slot)=>({
    state:'placed',slotIndex:slot,revealed:false,flipping:false,flying:false,
    targetPos:position.clone(),targetQuat:cardRotationForYaw(0),
    mesh:new THREE.Object3D(),bendUniform:{value:0},
    prepared:{orientation:'upright',card:{id:'test-'+slot,correspondences:{polarity:'neutre'},meanings:{upright:{generalEssence:'Test.'},reversedOrIllDignified:{}}}}
  });
  const a=makeCard(0),b=makeCard(1),stale=makeCard(2),events=[];
  for(const c of [a,b,stale]){c.mesh.position.copy(c.targetPos);c.mesh.quaternion.copy(c.targetQuat);}
  Object.assign(engine,{
    alive:true,readingStageMode:'reveal',cards:[a,b,stale],spreadCardScale:1,clock:{elapsedTime:4},
    ensureCardFrontLoaded(){},getSlotWorldTransform(){return {rotY:0};},
    audio:{playCardFlip(){events.push('flip');},playPigeonCoo(){events.push('coo');}},
    whitePigeon:{triggerCardTurning(){events.push('watch');},triggerCardReveal(){events.push('reaction');}},
    callbacks:{onCardRevealed(slot){events.push('published:'+slot);}}
  });
  engine.revealCard(a);engine.revealCard(a);
  assert.deepEqual(events,['flip','watch']);
  assert.ok(a.revealed&&a.flipping&&a.flipOrigin);
  engine.revealCard(b);engine.completeCardReveal(a);engine.completeCardReveal(a);
  assert.deepEqual(events,['flip','watch','flip','watch','published:0']);
  engine.completeCardReveal(b);
  assert.deepEqual(events.slice(-3),['published:0','published:1','reaction']);
  assert.ok(!b.flipping&&b.mesh.position.equals(b.targetPos));
  engine.revealCard(stale);engine.cards=[];
  engine.completeCardReveal(stale);
  assert.ok(!events.includes('published:2'));
  // Accessible immediate completion uses the same once-only publication.
  const instant=makeCard(3);engine.cards=[instant];engine.watchedFlip=null;
  globalThis.matchMedia=()=>({matches:true});
  try{engine.revealCard(instant);engine.revealCard(instant);}
  finally{delete globalThis.matchMedia;}
  assert.equal(events.filter(x=>x==='published:3').length,1);
  assert.ok(!instant.flipping);
});

test('reversed cards share the back, the turn and its side; only the hidden face is upside down',async()=>{
  const {buildCardGeometry}=await import('../src/renderer/CardGeometry.ts');
  const m=cardMetrics([58,98]),a=buildCardGeometry(m),b=buildCardGeometry(m,true);
  const uv=g=>g.attributes.uv,n=a.attributes.normal;
  for(let i=0;i<n.count;i++){
    const front=n.getY(i)>.99;
    assert.ok(Math.abs(uv(b).getX(i)-(front?1-uv(a).getX(i):uv(a).getX(i)))<1e-6);
    assert.ok(Math.abs(uv(b).getY(i)-(front?1-uv(a).getY(i):uv(a).getY(i)))<1e-6);
  }
  for(let slot=0;slot<9;slot++)for(const jitter of [-.002,0,.002]){
    const s=nineSlot(slot,m),position=new THREE.Vector3(s.x,s.y,s.z);
    const target={position,rotation:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,s.yaw,0))};
    const origin={position,rotation:cardRotationForYaw(s.yaw+jitter,jitter)};
    const right=new THREE.Vector3(1,0,0).applyQuaternion(sampleCardReveal(origin,target,m,1,.5).rotation);
    assert.ok(right.y>.98,'slot '+slot+' turns to the other side');
  }
});

test('Squiky and the chime celebrate a good card upright, never reversed',async()=>{
  const {MysticSceneEngine}=await import('../src/renderer/MysticSceneEngine.ts');
  const {default:deck}=await import('../src/data/decks/belline.json',{with:{type:'json'}});
  const card=deck.cards.find(c=>c.id==='belline_05');
  for(const [orientation,happy] of [['upright',true],['reversed',false]]){
    const events=[],engine=Object.create(MysticSceneEngine.prototype);
    const c={slotIndex:0,flipping:true,targetPos:new THREE.Vector3(),targetQuat:new THREE.Quaternion(),
      mesh:new THREE.Object3D(),bendUniform:{value:0},prepared:{orientation,card}};
    Object.assign(engine,{cards:[c],watchedFlip:null,spreadCardScale:1,clock:{elapsedTime:0},callbacks:{onCardRevealed(){}},
      audio:{playMysticChime:()=>events.push('chime'),playPigeonCoo:()=>events.push('coo')},
      whitePigeon:{getBillGrip:()=>new THREE.Vector3(),triggerCardReveal:(_,mood)=>events.push(mood)}});
    engine.completeCardReveal(c);
    assert.deepEqual(events,happy?['chime',true,'coo']:[false],orientation);
  }
});
