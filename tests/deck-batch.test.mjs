import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {DeckBatch} from '../src/renderer/DeckBatch.ts';
import {buildCardGeometry} from '../src/renderer/CardGeometry.ts';

test('53 backs share three groups, remaining individually pickable and leaving the batch on draw',()=>{
  const geometry=buildCardGeometry({width:.058,height:.098,thickness:.00035});
  const edge=new THREE.MeshPhysicalNodeMaterial(),back=new THREE.MeshPhysicalNodeMaterial();
  const batch=new DeckBatch(geometry,edge,back,53);
  const scene=new THREE.Scene();
  scene.add(batch.mesh);
  const cards=Array.from({length:53},(_,i)=>{
    const mesh=new THREE.Mesh(geometry,[edge,edge,back,back,edge,edge]);
    mesh.position.set(0,i*.0004,0);mesh.rotation.z=Math.PI;scene.add(mesh);
    return {mesh,state:'fan',frontLoaded:false,flying:false,flipping:false,bendUniform:{value:0}};
  });
  batch.sync(cards);scene.updateMatrixWorld();
  assert.equal(batch.mesh.count,53);assert.equal(batch.mesh.geometry.groups.length,3);
  assert.ok(cards.every(c=>!c.mesh.visible));
  const ray=new THREE.Raycaster(new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0));
  assert.equal(ray.intersectObjects(cards.map(c=>c.mesh),false)[0].object,cards[52].mesh);
  cards[52].state='placed';cards[51].flying=true;cards[50].bendUniform.value=.001;
  cards[49].frontLoaded=true;cards[48].flipping=true;
  batch.sync(cards);
  assert.equal(batch.mesh.count,49);
  assert.deepEqual(cards.slice(48).map(c=>c.mesh.visible),[true,true,false,true,true]);
  const lift=batch.mesh.geometry.getAttribute('paperLift');
  assert.ok(Math.abs(lift.getY(48)+.001)<1e-8);
  assert.equal(batch.mesh.material[0].positionNode,batch.mesh.material[3].positionNode);
  assert.ok(batch.mesh.material[0].positionNode);
  for(const c of cards){c.state='fan';c.flying=c.flipping=c.frontLoaded=false;c.bendUniform.value=-.011;}
  batch.sync(cards);
  assert.equal(batch.mesh.count,53);
  assert.ok(cards.every(c=>!c.mesh.visible));
  assert.ok(Math.abs(lift.getY(0)-.011)<1e-8);
  const m=new THREE.Matrix4();batch.mesh.getMatrixAt(47,m);
  assert.ok(Math.abs(m.elements[13]-47*.0004)<1e-8);
  batch.dispose();assert.equal(batch.mesh.parent,null);
});

test('table herbs remain outside the square, above the cloth, in one draw',async()=>{
  const {makeTableHerbs}=await import('../src/renderer/CabinArtDetails.ts');
  const sprig=makeTableHerbs(),g=sprig.geometry;
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.x>.14&&g.boundingBox.max.x<.37);
  assert.ok(g.boundingBox.min.y>=.0015);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  assert.equal(g.groups.length,0);
});

test('repeat shuffle retains the physical pack, refreshes card orientations, and settles in ledger order',async()=>{
  const {MysticSceneEngine}=await import('../src/renderer/MysticSceneEngine.ts');
  for(const size of [22,36,53]){
    const engine=Object.create(MysticSceneEngine.prototype);
    const spread={id:'box_of_nine',cardCount:9};
    const cards=Array.from({length:size},(_,i)=>({
      prepared:{card:{id:'card_'+i},orientation:'upright'},state:'fan',
      targetPos:new THREE.Vector3(),targetQuat:new THREE.Quaternion(),targetBend:0
    }));
    const next=cards.map(c=>({card:c.prepared.card,orientation:'reversed'})).reverse();
    Object.assign(engine,{activeSpread:spread,nextSlotToFill:0,cards,ritualAnimationRevision:0,
      metrics:{width:.058,height:.098,thickness:.00035},spreadCardScale:1,
      grandTableauLinesGroup:new THREE.Group(),camera:{aspect:.48}});
    engine.loadPreparedDeck({getRemainingSnapshot:()=>next},spread);
    assert.equal(engine.cards,cards);
    cards.forEach((c,i)=>assert.equal(c.prepared,next[i]));
    engine.riffleAge=0;engine.fanFrozenByRitual=true;
    engine.advanceRiffle(.25);
    assert.ok(cards[0].targetPos.x<0&&cards[1].targetPos.x>0);
    assert.ok(cards.every(c=>c.targetBend<0));
    engine.advanceRiffle(.23);
    assert.ok(Math.abs(cards.at(-1).targetBend)<1e-8);
    assert.ok(cards[0].targetBend<0);
    engine.advanceRiffle(.38);
    assert.ok(cards.every(c=>c.targetPos.x===0&&c.targetBend===0));
    for(let i=1;i<size;i++)assert.ok(cards[i-1].targetPos.y>cards[i].targetPos.y);
    engine.advanceRiffle(.2);
    assert.equal(engine.fanFrozenByRitual,false);
  }
});

test('a card drawn during a cut keeps its place: the late steps of the cut are called off',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  globalThis.matchMedia=()=>({matches:false});
  t.after(()=>delete globalThis.matchMedia);
  const {MysticSceneEngine}=await import('../src/renderer/MysticSceneEngine.ts');
  for(const wait of [0,400,700,1000,1300]){
    const engine=Object.create(MysticSceneEngine.prototype);
    const cards=Array.from({length:12},(_,i)=>({
      prepared:{card:{id:'card_'+i},orientation:'upright'},state:'fan',mesh:new THREE.Object3D(),
      vel:new THREE.Vector3(),flightStartPos:new THREE.Vector3(),
      targetPos:new THREE.Vector3(),targetQuat:new THREE.Quaternion(),targetBend:0
    }));
    const left=cards.map(c=>c.prepared),place=new THREE.Vector3(.2,.001,.15);
    Object.assign(engine,{alive:true,readingStageMode:'draw',activeSpread:{slots:[{},{}]},nextSlotToFill:0,cards,
      ritualAnimationRevision:0,riffleAge:null,pigeonDeal:null,metrics:{width:.058,height:.098,thickness:.00035},spreadCardScale:1,
      slotMarkersGroup:new THREE.Group(),audio:{playCardSlide(){}},callbacks:{},
      ritualSpot:()=>({x:0,z:.2}),arrangeFan(){},prefetchCardFront(){},updateCardCount(){},
      getSlotWorldTransform:()=>({pos:place,rotY:0}),
      dealLedger:{getRemainingCount:()=>left.length,getRemainingSnapshot:()=>left,isCardStillAvailable:()=>true,dealCard:()=>left.shift()}});
    engine.playCutAnimation();
    t.mock.timers.tick(wait);
    try{engine.drawCardIntoNextSlot();}catch(error){if(cards[0].state!=='placed')throw error;}
    t.mock.timers.tick(2000);
    assert.equal(cards[0].state,'placed');
    assert.ok(cards[0].targetPos.equals(place),'après '+wait+' ms');
    assert.equal(engine.fanFrozenByRitual,false);
  }
});
