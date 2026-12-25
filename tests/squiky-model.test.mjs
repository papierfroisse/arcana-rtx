import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { WhitePigeonOracle } from '../src/renderer/WhitePigeonOracle.ts';

// Canvas drawing is covered by browser rendering, not this stub. This test
// constructs the real Three geometries, materials and articulation in Node.
function installCanvasStub() {
  const gradient={addColorStop(){}};
  const context={
    createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,
    fillRect(){},beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},
    lineTo(){},quadraticCurveTo(){},clip(){},save(){},restore(){},
  };
  globalThis.document={createElement:(tag)=>{
    assert.equal(tag,'canvas');
    return {width:0,height:0,getContext:()=>context};
  }};
}
function checkFinite(root) {
  root.traverse(o=>{
    if(!o.isMesh)return;
    for(const name of ['position','normal']){
      const a=o.geometry.getAttribute(name);
      if(a)assert.ok(a.array.every(Number.isFinite), name+' on '+o.uuid);
    }
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
  });
}
function footBounds(root,name){
  return new THREE.Box3().setFromObject(root.getObjectByName(name),true);
}
test('real Squiky geometry has finite vertices, fixed planted feet and a moving head and chest',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    const root=bird.root;
    root.updateMatrixWorld(true);
    checkFinite(root);
    const left=footBounds(root,'Squiky.leftFoot');
    const right=footBounds(root,'Squiky.rightFoot');
    for(const box of [left,right]){
      assert.ok(box.min.y>-.005 && box.min.y<.008,'toes rest at tabletop '+box.min.y);
    }
    const original=root.position.clone();
    const viewer=new THREE.Vector3(0,.5,.94),card=new THREE.Vector3(.2,.004,.03);
    const start=new THREE.Vector3(-.2,.03,.35);
    const head=root.getObjectByName('Squiky.head');
    const initial=head.quaternion.clone();
    const plumage=root.getObjectByName('Squiky.continuousPlumage');
    const positions=plumage.geometry.getAttribute('position');
    const originalPlumage=positions.array.slice();
    bird.triggerCardPick(start,card);
    let blinkMeshes=false;
    for(let i=0;i<240;i++){
      if(i===17)bird.triggerCardReveal(card,true);
      bird.update(1/60,viewer,card);
      root.updateMatrixWorld(true);
      // Lids are dynamic surfaces; detect actual active lid geometry.
      root.traverse(o=>{if(o.isMesh && o.visible && o.name==='Squiky.upperLid')blinkMeshes=true;});
      if(i%30===0)checkFinite(root);
      assert.ok(root.position.equals(original));
    }
    assert.ok(blinkMeshes,'at least one real blink surface activates');
    assert.ok(head.quaternion.angleTo(initial)>.15);
    assert.ok(positions.array.some((p,i)=>originalPlumage[i]!==p),'head and neck deform together');
    for(let i=0;i<positions.count;i++){if(originalPlumage[i*3+1]<.018){
      assert.deepEqual(positions.array.slice(i*3,i*3+3),originalPlumage.slice(i*3,i*3+3));
    }}
    assert.ok(footBounds(root,'Squiky.leftFoot').equals(left));
    assert.ok(footBounds(root,'Squiky.rightFoot').equals(right));
  } finally {delete globalThis.document;}
});

test('guided pose puts the real bill marker on the requested contact point',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    const root=new THREE.Vector3(-.2,.002,-.1);
    for(const yaw of [-1.4,0,.7,2.4]){
      for(const [forward,gripY] of [[.147,.002],[.147,.018],[.14,.07],[.128,.155]]){
        bird.applyDealPose({phase:'place',root,yaw,forward,gripY,jaw:0,walk:0,distance:0,attached:true,placed:false,done:false});
        const expected=new THREE.Vector3(root.x+Math.sin(yaw)*forward,gripY,root.z+Math.cos(yaw)*forward);
        assert.ok(bird.getBillGrip().distanceTo(expected)<1e-7);
        checkFinite(bird.root);
        for(const name of ['Squiky.leftFoot','Squiky.rightFoot']){
          const b=footBounds(bird.root,name);
          assert.ok(b.min.y>-.005&&b.min.y<.008,'planted feet at contact');
        }
        const body=bird.root.getObjectByName('Squiky.continuousPlumage');
        assert.ok(new THREE.Box3().setFromObject(body,true).min.y>.0015,'belly stays above cloth');
        const head=bird.root.getObjectByName('Squiky.head');
        assert.ok(head.position.y>.045&&head.position.y<.20,'neck excursion '+head.position.y);
      }
    }
    bird.resetAttention();
  }finally{delete globalThis.document}
});

test('articulated feet follow actual world anchors during stance and turn',async()=>{
  const {sampleGait}=await import('../src/renderer/SquikyGait.ts');
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    const from={root:new THREE.Vector3(-.2,.002,-.1),yaw:0};
    const to={root:new THREE.Vector3(-.13,.002,-.06),yaw:.8};
    for(let i=0;i<=40;i++){
      const q=i/40,gait=sampleGait(from,to,q),root=from.root.clone().lerp(to.root,q),yaw=.8*q;
      bird.applyDealPose({phase:'carry',root,yaw,forward:.14,gripY:.155,jaw:0,walk:gait.activity,
        distance:q*.08,attached:true,placed:false,done:false,feet:gait.feet,gaitPhase:gait.phase});
      for(let j=0;j<2;j++){
        const group=bird.root.getObjectByName(j===0?'Squiky.leftFoot':'Squiky.rightFoot');
        assert.ok(group.getWorldPosition(new THREE.Vector3()).distanceTo(gait.feet[j].position)<1e-7);
        const box=new THREE.Box3().setFromObject(group,true);
        assert.ok(box.min.y>-.005,'toe intersects table');
      }
    }
    bird.resetAttention();bird.update(1/60,new THREE.Vector3(0,.5,.94),null);checkFinite(bird.root);
  }finally{delete globalThis.document}
});

test('folded wings have fine overlapping vanes within the mesh budget; bill meets its contact',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(),root=bird.root;
    root.updateMatrixWorld(true);
    let triangles=0;
    const featherMeshes=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      if(o.name==='Squiky.foldedWingFeathers')featherMeshes.push(o);
    });
    assert.equal(featherMeshes.length,2);
    assert.ok(featherMeshes.every(o=>o.geometry.attributes.position.count>=4500));
    assert.ok(triangles<60_000,'bird triangle budget '+triangles);
    const nearest=(mesh,point)=>{
      const vertex=new THREE.Vector3();let distance=Infinity;
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        vertex.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
        distance=Math.min(distance,vertex.distanceTo(point));
      }
      return distance;
    };
    const pose={phase:'grasp',root:new THREE.Vector3(0,.002,0),yaw:.72,forward:.147,
      gripY:.003,jaw:0,walk:0,distance:0,attached:true,placed:false,done:false};
    bird.applyDealPose(pose);
    const grip=bird.getBillGrip(),upper=root.getObjectByName('Squiky.upperBill'),lower=root.getObjectByName('Squiky.lowerBill');
    const upperGap=nearest(upper,grip),lowerGap=nearest(lower,grip);
    assert.ok(upperGap<.0025,'upper bill gap '+upperGap);
    assert.ok(lowerGap<.0025,'lower bill gap '+lowerGap);
    bird.applyDealPose({...pose,jaw:.24});
    assert.ok(nearest(lower,bird.getBillGrip())>lowerGap+.002,'lower mandible opens away from contact');
    assert.ok(Math.abs(nearest(upper,bird.getBillGrip())-upperGap)<1e-8);
  }finally{delete globalThis.document}
});

test('guided entry blends from the actual idle rig, then inspects laterally without moving feet',async()=>{
  const {SquikyDeal,cardRotationForYaw,gripForCard}=await import('../src/renderer/SquikyDeal.ts');
  const {cardMetrics,stackLayerY,NINE_STACK,nineSlot}=await import('../src/renderer/TableLayout.ts');
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    const m=cardMetrics([58,98]),s=nineSlot(8,m);
    const viewer=new THREE.Vector3(.2,.35,.7),pile=new THREE.Vector3(NINE_STACK.x,stackLayerY(40,m.thickness),NINE_STACK.z);
    const target=new THREE.Vector3(s.x,s.y,s.z);
    for(let i=0;i<60;i++)bird.update(1/60,viewer,null);
    const head=bird.root.getObjectByName('Squiky.head'),before=head.quaternion.clone(),tip=bird.getBillGrip();
    const plan=new SquikyDeal(bird.root.position,bird.root.rotation.y,gripForCard(pile,cardRotationForYaw(NINE_STACK.yaw),m.height),
      NINE_STACK.yaw,gripForCard(target,cardRotationForYaw(s.yaw),m.height),s.yaw,false,m.height);
    bird.beginDeal();
    bird.applyDealPose(plan.sample(0));
    assert.ok(head.quaternion.angleTo(before)<1e-7);
    assert.ok(bird.getBillGrip().distanceTo(tip)<1e-7,'no first frame teleport of the bill');
    bird.applyDealPose(plan.sample(.09));
    assert.ok(head.quaternion.angleTo(before)>0);
    let inspected=false,checked=false;
    for(let t=0;t<plan.duration;t+=.015){
      const p=plan.sample(t);
      if((p.phase==='inspect'||p.phase==='check')&&Math.abs(p.lookYaw)>.10){
        bird.applyDealPose(p);
        assert.ok(Math.abs(head.rotation.z)>.08,'lateral examination pose');
        for(let i=0;i<2;i++){
          const foot=bird.root.getObjectByName(i===0?'Squiky.leftFoot':'Squiky.rightFoot');
          assert.ok(p.feet[i].planted);
          assert.ok(foot.getWorldPosition(new THREE.Vector3()).distanceTo(p.feet[i].position)<1e-7);
        }
        checkFinite(bird.root);
        if(p.phase==='inspect')inspected=true;else checked=true;
      }
    }
    assert.ok(inspected&&checked);
  }finally{delete globalThis.document}
});

test('bow uses a single continuous skin, keeps its UV seam welded and normals unit length',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    const skin=bird.root.getObjectByName('Squiky.continuousPlumage');
    const p=skin.geometry.attributes.position,n=skin.geometry.attributes.normal;
    const rest=p.array.slice();
    assert.equal(bird.root.getObjectByName('Squiky.neckUnderplumage'),undefined);
    // Both flexion and extension incl. extreme card contact, then return.
    for(const gripY of [.155,.12,.08,.04,.018,.002,.018,.06,.12,.155]){
      bird.applyDealPose({phase:'place',root:new THREE.Vector3(0,.002,0),yaw:.72,
        forward:THREE.MathUtils.lerp(.147,.128,gripY/.155),gripY,jaw:0,walk:0,distance:0,attached:true,placed:false,done:false});
      for(let row=0;row<=52;row++){
        const a=row*49,b=a+48;
        assert.ok(new THREE.Vector3().fromBufferAttribute(p,a).distanceTo(new THREE.Vector3().fromBufferAttribute(p,b))<1e-7);
        assert.ok(new THREE.Vector3().fromBufferAttribute(n,a).distanceTo(new THREE.Vector3().fromBufferAttribute(n,b))<1e-6);
      }
      for(let i=0;i<p.count;i++){
        assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(n,i).length()-1)<1e-5,'normal length');
        if(rest[i*3+1]<.085)assert.equal(p.getY(i),rest[i*3+1]);
      }
    }
  }finally{delete globalThis.document}
});

test('feather fibre maps are deterministic, lightweight, correctly encoded and not baked dark',async()=>{
  const {buildVaneMaps}=await import('../src/renderer/FeatherSurface.ts');
  const a=buildVaneMaps(),b=buildVaneMaps();
  for(const key of ['albedo','normal','roughness']){
    const t=a[key];
    assert.notEqual(t,b[key],'independent texture lifetime');
    assert.equal(t.image.width,128);
    assert.equal(t.image.height,256);
    assert.equal(t.image.data.length,128*256*4);
    assert.deepEqual(t.image.data,b[key].image.data);
    assert.equal(t.generateMipmaps,true);
    assert.equal(t.minFilter,THREE.LinearMipmapLinearFilter);
    assert.equal(t.colorSpace,key==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace);
    const data=t.image.data,values=new Set();
    for(let i=0;i<data.length;i+=4){
      assert.equal(data[i+3],255);
      if(key==='albedo')assert.ok(data[i+2]>=220);
      if(key==='normal'){
        const v=new THREE.Vector3(data[i]/127.5-1,data[i+1]/127.5-1,data[i+2]/127.5-1);
        assert.ok(Math.abs(v.length()-1)<.012);
        assert.ok(v.z>.91);
      }
      values.add(data[i]);
    }
    assert.ok(values.size>10,'map has actual microvariation');
    t.dispose();b[key].dispose();
  }
});

test('breath and mantle shake alter the mesh locally without stretching the skull or shifting the held card',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),root=bird.root;
    const skin=root.getObjectByName('Squiky.continuousPlumage');
    const p=skin.geometry.attributes.position,rest=p.array.slice();
    const pose={phase:'carry',root:new THREE.Vector3(0,.002,0),yaw:.72,forward:.128,
      gripY:.155,jaw:0,walk:0,distance:0,attached:true,placed:false,done:false};
    bird.applyDealPose(pose);
    const neutral=p.array.slice(),bill=bird.getBillGrip();
    const skull=root.getObjectByName('Squiky.head').matrixWorld.clone();
    const left=footBounds(root,'Squiky.leftFoot');
    bird.applyDealPose({...pose,breath:.012});
    let variation=0;
    for(let i=0;i<p.count;i++){
      const y=rest[i*3+1];
      assert.equal(p.getY(i),neutral[i*3+1]);
      if(y<.018||y>=.085)assert.deepEqual(p.array.slice(i*3,i*3+3),neutral.slice(i*3,i*3+3));
      else variation=Math.max(variation,Math.abs(p.getZ(i)-neutral[i*3+2]));
    }
    assert.ok(variation>.0006&&variation<.001);
    assert.ok(bill.distanceTo(bird.getBillGrip())<1e-8);
    assert.ok(skull.equals(root.getObjectByName('Squiky.head').matrixWorld));
    assert.ok(left.equals(footBounds(root,'Squiky.leftFoot')));
    bird.applyDealPose(pose);
    assert.deepEqual(p.array,neutral,'chest returns exactly without accumulated drift');
    bird.resetAttention();
    const viewer=new THREE.Vector3(.2,.35,.7);
    for(let i=0;i<390;i++)bird.update(1/60,viewer,null);
    assert.ok(root.getObjectByName('Squiky.head').parent.scale.equals(new THREE.Vector3(1,1,1)),'no whole-body scaling');
    checkFinite(root);
  }finally{delete globalThis.document}
});

test('grooming finds the live shoulder covert without sliding the feet',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),root=bird.root,viewer=new THREE.Vector3(.36,.34,.7);
    root.updateMatrixWorld(true);
    const left=footBounds(root,'Squiky.leftFoot');
    const wing=root.getObjectByName('Squiky.leftWing').getObjectByName('Squiky.foldedWingFeathers');
    // Sample the sustained first grooming beat in the real articulated model.
    for(let i=0;i<714;i++)bird.update(1/60,viewer,null);
    root.updateMatrixWorld(true);
    const grip=bird.getBillGrip(),p=wing.geometry.attributes.position,v=new THREE.Vector3();
    let gap=Infinity;
    for(let i=0;i<p.count;i++)gap=Math.min(gap,v.fromBufferAttribute(p,i).applyMatrix4(wing.matrixWorld).distanceTo(grip));
    assert.ok(gap<.003,'bill close to moving feathers, gap '+gap);
    assert.ok(left.equals(footBounds(root,'Squiky.leftFoot')));
    bird.triggerCardStudy(new THREE.Vector3(.1,.003,.06));
    for(let i=0;i<48;i++)bird.update(1/60,viewer,new THREE.Vector3(.1,.003,.06));
    assert.ok(root.getObjectByName('Squiky.head').rotation.y>-.8);
    checkFinite(root);
  }finally{delete globalThis.document}
});
