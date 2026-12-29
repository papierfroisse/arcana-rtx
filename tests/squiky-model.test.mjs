import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { WhitePigeonOracle } from '../src/renderer/WhitePigeonOracle.ts';
import {loadReadings} from '../src/engine/CardVoice.ts';
await loadReadings();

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
      // The open wings are drawn for one second only, and hidden at rest.
      if(!o.isMesh||!o.visible)return;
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

test('the continuous head and body actually retain all PBR maps and share the same atlas with the wing support',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5);
    const skin=bird.root.getObjectByName('Squiky.continuousPlumage');
    const wing=bird.root.getObjectByName('Squiky.wingSupport');
    assert.ok(skin.material.vertexColors);
    assert.notEqual(skin.material,wing.material);
    assert.equal(wing.material.vertexColors,false);
    // Regression: MeshPhysicalNodeMaterial.clone() silently dropped these.
    for(const key of ['map','normalMap','roughnessMap']){
      assert.equal(skin.material[key].isDataTexture,true,key+' must be on the actual displayed body');
      assert.equal(skin.material[key],wing.material[key],'share the same GPU texture, not a second atlas');
    }
    assert.ok(skin.material.normalScale.x>.5);
    assert.ok(skin.material.sheen>.3&&skin.material.roughness<1);
    assert.equal(skin.geometry.attributes.uv.count,skin.geometry.attributes.position.count);
  }finally{delete globalThis.document}
});

test('body plumage atlas has finer forehead relief, seamless u and nearly flat poles; map values remain physically plausible',async()=>{
  const {buildBodyPlumageMaps}=await import('../src/renderer/PlumageSurface.ts');
  const a=buildBodyPlumageMaps(),b=buildBodyPlumageMaps();
  const S=512;
  for(const key of ['albedo','normal','roughness']){
    const t=a[key];
    assert.notEqual(t,b[key]);assert.equal(t.image.width,S);assert.equal(t.image.height,S);
    assert.equal(t.image.data,b[key].image.data,'reuse deterministic, immutable-by-convention source pixels');
    assert.equal(t.image.data.byteLength,S*S*4);
    assert.equal(t.colorSpace,key==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace);
    assert.equal(t.wrapS,THREE.RepeatWrapping);assert.equal(t.wrapT,THREE.ClampToEdgeWrapping);
    assert.equal(t.minFilter,THREE.LinearMipmapLinearFilter);assert.equal(t.generateMipmaps,true);
  }
  const al=a.albedo.image.data,no=a.normal.image.data,ro=a.roughness.image.data;
  let seam=0,interior=0,face=0,neck=0,f=0,n=0,maxPole=0;
  for(let y=0;y<S;y++){
    for(let k=0;k<2;k++){
      seam+=Math.abs(no[y*S*4+k]-no[(y*S+S-1)*4+k]);
      interior+=Math.abs(no[(y*S+255)*4+k]-no[(y*S+256)*4+k]);
    }
    for(let x=0;x<S;x++){
      const i=(y*S+x)*4;
      assert.ok(al[i+2]>=226&&al[i]>=235);
      assert.ok(ro[i]>=205&&ro[i]<=245);
      assert.equal(al[i+3],255);assert.equal(no[i+3],255);assert.equal(ro[i+3],255);
      const nx=no[i]/127.5-1,ny=no[i+1]/127.5-1,nz=no[i+2]/127.5-1;
      assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.012);
      assert.ok(nz>.60);
      const slope=Math.abs(nx)+Math.abs(ny);
      if(y<3||y>S-4)maxPole=Math.max(maxPole,slope);
      if(x>100&&x<155&&y>430&&y<475){face+=slope;f++;}
      if(x>100&&x<155&&y>280&&y<360){neck+=slope;n++;}
    }
  }
  assert.ok(seam<=interior*1.35,'UV join no more abrupt than an interior column');
  assert.ok(maxPole<.09,'smooth polar region');
  assert.ok(face/f<neck/n*.65,'face finer than neck');
  assert.ok(neck/n>.1,'actual feather relief');
  for(const key of ['albedo','normal','roughness']){a[key].dispose();b[key].dispose();}
});

test('the recessed eyes have real dark iris variation and covering eyelids, and the bill and cere keep local colours',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),eyes=[],upper=[],lower=[],ceres=[];
    bird.root.traverse(o=>{
      if(o.name==='Squiky.eye')eyes.push(o);
      if(o.name==='Squiky.upperLid')upper.push(o);
      if(o.name==='Squiky.lowerLid')lower.push(o);
      if(o.name==='Squiky.cere')ceres.push(o);
    });
    assert.equal(eyes.length,2);assert.equal(ceres.length,1);
    for(const eye of eyes){
      assert.ok(eye.scale.z<=.41);
      assert.ok(eye.material.vertexColors&&!eye.material.isMeshBasicMaterial);
      assert.ok(eye.material.clearcoat>.5);
      const a=eye.geometry.attributes.color.array;
      assert.ok(Math.max(...a)>Math.min(...a)*4,'dark iris and limbal variation');
    }
    for(const n of ['Squiky.upperBill','Squiky.lowerBill','Squiky.cere']){
      const o=bird.root.getObjectByName(n);
      assert.ok(o.material.vertexColors&&o.geometry.attributes.color.count===o.geometry.attributes.position.count);
    }
    const pose={phase:'carry',root:new THREE.Vector3(0,.002,0),yaw:.72,forward:.128,
      gripY:.155,jaw:0,walk:0,distance:0,attached:true,placed:false,done:false};
    bird.applyDealPose({...pose,blink:1});
    for(let i=0;i<2;i++){
      const a=upper[i].geometry.attributes.position,b=lower[i].geometry.attributes.position;
      assert.ok(upper[i].visible&&lower[i].visible);
      for(let j=0;j<17;j++){
        const point=new THREE.Vector3().fromBufferAttribute(a,8*17+j);
        assert.ok(point.distanceTo(new THREE.Vector3().fromBufferAttribute(b,j))<1e-8,'lids meet');
      }
    }
    bird.applyDealPose({...pose,blink:0});
    assert.ok(upper.every(x=>!x.visible)&&lower.every(x=>!x.visible));
  }finally{delete globalThis.document}
});

import {CONTACT_Y,TOE_CONTACT_Y,footContactAtLift} from '../src/renderer/TableContact.ts';
test('actual contact decals track each world-planted foot and remain beneath the paper during a stride',async()=>{
  const {sampleGait}=await import('../src/renderer/SquikyGait.ts');
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),from={root:bird.root.position.clone(),yaw:bird.root.rotation.y};
    const to={root:from.root.clone().add(new THREE.Vector3(-.06,0,.14)),yaw:-.3};
    let lifts=0;
    for(let i=0;i<=40;i++){
      const p=i/40,gait=sampleGait(from,to,p),root=from.root.clone().lerp(to.root,p);
      bird.applyDealPose({phase:'carry',root,yaw:from.yaw+(to.yaw-from.yaw)*p,forward:.128,gripY:.155,
        jaw:0,walk:gait.activity,distance:p*.14,attached:true,placed:false,done:false,feet:gait.feet,gaitPhase:gait.phase});
      const body=bird.root.getObjectByName('Squiky.bodyContact');
      assert.ok(Math.abs(body.getWorldPosition(new THREE.Vector3()).y-CONTACT_Y)<1e-8);
      assert.ok(body.material.transparent&&!body.material.depthWrite&&!body.castShadow);
      for(let j=0;j<2;j++){
        const foot=gait.feet[j],shadow=bird.root.getObjectByName(j===0?'Squiky.leftContact':'Squiky.rightContact');
        const expected=foot.position.clone().add(new THREE.Vector3(Math.sin(foot.yaw)*.006*bird.root.scale.x,0,Math.cos(foot.yaw)*.006*bird.root.scale.x));
        expected.y=TOE_CONTACT_Y;
        assert.ok(shadow.getWorldPosition(new THREE.Vector3()).distanceTo(expected)<1e-7);
        assert.ok(Math.abs(shadow.material.opacity-footContactAtLift(foot.position.y-root.y-.056*bird.root.scale.x).opacity)<1e-7);
        if(!foot.planted&&foot.position.y-root.y-.056*bird.root.scale.x>.008){lifts++;assert.ok(shadow.material.opacity<.3);}
      }
    }
    assert.ok(lifts>0);
    bird.resetAttention();bird.setVisible(false);assert.equal(bird.root.visible,false);
    bird.setVisible(true);bird.root.updateMatrixWorld(true);
    assert.ok(Math.abs(bird.root.getObjectByName('Squiky.leftContact').material.opacity-.72)<1e-6);
    bird.disposeContact();
  }finally{delete globalThis.document;}
});

import {sampleTurn,TURN} from '../src/renderer/SquikyTurn.ts';
import {cardMetrics,cardSurfaceY,nineSlot,tablePlan} from '../src/renderer/TableLayout.ts';
test('Squiky turns Réussite with the bill on the same corner and a stationary hinge',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(),m=cardMetrics([58,98]);
    for(let i=0;i<=120;i++){
      const frame=sampleTurn(TURN.touch+(TURN.land-TURN.touch)*i/120,m);
      bird.applyDealPose(frame.pose,frame.sideAngle);
      const grip=frame.corner.applyQuaternion(frame.rotation).add(frame.center);
      assert.ok(grip.distanceTo(bird.getBillGrip())<.0001, String(grip.distanceTo(bird.getBillGrip())));
      const pivot=new THREE.Vector3(-m.width/2,0,0).applyQuaternion(frame.rotation).add(frame.center);
      assert.ok(pivot.distanceTo(new THREE.Vector3(-.035,cardSurfaceY(m.thickness),-.03))<1e-8);
    }
    assert.ok(sampleTurn(TURN.end,m).pose.done);
  }finally{delete globalThis.document}
});

import {turnFrame} from '../src/renderer/SquikyTurn.ts';
test('phone framing includes the real bird and paper through all three takes',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(),m=cardMetrics([58,98]);
    const cameras=[320/740,390/844,9/16,1,16/9,844/390].map(aspect=>{
      const f=turnFrame(aspect),camera=new THREE.PerspectiveCamera(f.fov,aspect,.01,12);
      camera.position.set(...f.position);
      camera.lookAt(...f.look);
      camera.updateMatrixWorld();
      return camera;
    });
    for(const variant of [0,1,2]){
      for(const t of [0,.5,1.1,TURN.touch,2.1,TURN.land,3,3.8,4.02,TURN.end]){
        const f=sampleTurn(t,m,variant);
        assert.ok(Math.abs(f.pose.breath)<.03);
        bird.applyDealPose(f.pose,f.sideAngle);
        if(f.pose.attached)assert.ok(f.corner.clone().applyQuaternion(f.rotation).add(f.center).distanceTo(bird.getBillGrip())<.0001);
        const points=[bird.getBillGrip()];
        for(const x of [-1,1])for(const z of [-1,1])
          points.push(new THREE.Vector3(x*m.width/2,0,z*m.height/2).applyQuaternion(f.rotation).add(f.center));
        bird.root.traverse(o=>{
          if(!o.isMesh||o.geometry.type==="PlaneGeometry")return;
          const box=new THREE.Box3().setFromObject(o,true);
          points.push(box.min,box.max);
        });
        for(const camera of cameras)for(const p of points){
          const q=p.clone().project(camera);
          assert.ok(Math.abs(q.x)<1&&Math.abs(q.y)<1,JSON.stringify({t,aspect:camera.aspect,p,q}));
        }
      }
    }
  }finally{delete globalThis.document}
});

test('bill shadow follows contact and one eye stays in view during the turn',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(),m=cardMetrics([58,98]);
    const eyes=bird.root.getObjectsByProperty('name','Squiky.eye');
    const shadow=bird.root.getObjectByName('Squiky.billContact');
    for(const t of [0,TURN.touch,1.8,2.1,2.3,TURN.land,TURN.end]){
      const f=sampleTurn(t,m);
      bird.applyDealPose(f.pose,f.sideAngle);
      const tip=bird.getBillGrip(),spot=shadow.getWorldPosition(new THREE.Vector3());
      assert.ok(Math.hypot(tip.x-spot.x,tip.z-spot.z)<1e-6);
      assert.equal(shadow.visible,f.pose.attached);
      if(!f.pose.attached)continue;
      for(const aspect of [390/844,16/9]){
        const origin=new THREE.Vector3(...turnFrame(aspect).position);
        assert.ok(eyes.some(eye=>{
          const to=eye.getWorldPosition(new THREE.Vector3()).sub(origin);
          const ray=new THREE.Raycaster(origin,to.clone().normalize(),0,to.length());
          return ray.intersectObject(bird.root,true).find(h=>h.object.geometry.type!=='PlaneGeometry')?.object===eye;
        }), 'eye occluded at '+t);
      }
    }
  }finally{delete globalThis.document}
});

test('folded vanes face outwards on both sides and breast contours stop beneath the throat',()=>{
  installCanvasStub();
  try{
    const {root}=new WhitePigeonOracle();
    const wings=root.getObjectsByProperty('name','Squiky.foldedWingFeathers');
    assert.equal(wings.length,2);
    for(const wing of wings){
      const side=Math.sign(wing.parent.position.x),normal=wing.geometry.attributes.normal;
      let outward=0;
      for(let i=0;i<normal.count;i++)outward+=side*normal.getX(i);
      assert.ok(outward/normal.count>.7,wing.parent.name);
    }
    const p=root.getObjectByName('Squiky.softCoat').geometry.userData.roots;
    let bib=0;
    for(let i=0;i<p.length;i+=3){
      assert.ok(Number.isFinite(p[i]+p[i+1]+p[i+2]));
      if(p[i+2]>.055&&p[i+1]<.085)bib++;
      assert.ok(Math.hypot(Math.abs(p[i])-.01866,p[i+1]-.1438,p[i+2]-.0434)>.0054,'eyes stay clear');
    }
    assert.ok(bib>150,'soft breast feathers '+bib);
  }finally{delete globalThis.document}
});

import {MysticSceneEngine} from '../src/renderer/MysticSceneEngine.ts';

test('top row turns remain inside their footprint, with continuous grip and proper reversed orientation',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(),m=cardMetrics([58,98]);
    for(const slot of [0,1,2]){
      const {x,y,z,yaw}=nineSlot(slot,m);
      const plan={position:new THREE.Vector3(x,y,z),yaw,
        start:{root:bird.root.position.clone(),yaw:bird.root.rotation.y}};
      const expected=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,Math.PI));
      const axis=new THREE.Vector3(0,1,0);
      assert.ok(sampleTurn(0,m,slot,0,'study',plan).rotation.angleTo(expected)<1e-6);
      bird.beginDeal();
      for(let k=0;k<=40;k++){
        const f=sampleTurn(TURN.touch+(TURN.land-TURN.touch)*k/40,m,slot,0,'study',plan);
        bird.applyDealPose(f.pose,f.sideAngle);
        const tip=f.corner.clone().applyQuaternion(f.rotation).add(f.center);
        assert.ok(tip.distanceTo(bird.getBillGrip())<.0001);
        for(const u of [-1,1])for(const v of [-1,1])for(const w of [-1,1]){
          const p=new THREE.Vector3(u*m.width/2,v*m.thickness/2,w*m.height/2)
            .applyQuaternion(f.rotation).add(f.center);
          assert.ok(p.y>=y-m.thickness/2-1e-8);
          p.sub(plan.position).applyAxisAngle(axis,-yaw);
          assert.ok(Math.abs(p.x)<m.width/2+.00001&&Math.abs(p.z)<m.height/2+.00001);
        }
      }
      const landed=sampleTurn(TURN.land,m,slot,0,'study',plan);
      assert.ok(landed.center.distanceTo(plan.position)<1e-8);
      expected.setFromEuler(new THREE.Euler(0,yaw,0));
      assert.ok(landed.rotation.angleTo(expected)<1e-6);
    }
  }finally{delete globalThis.document}
});

test('one reading at landing, duplicate input ignored, no second reveal after recovery',()=>{
  installCanvasStub();
  try{
    const events=[];
    const engine=new MysticSceneEngine({},{
      playContact:k=>events.push(k),playCardFlip:()=>events.push('flip'),playCardSlide:()=>events.push('land'),
      playPigeonCoo:()=>events.push('coo'),playMysticChime:()=>{}
    },{onCardRevealed:i=>events.push('read'+i)});
    engine.whitePigeon=new WhitePigeonOracle();
    engine.readingStageMode='reveal';engine.activeSpread={id:'box_of_nine',slots:[{},{position3D:[0,0,0]}]};
    engine.metrics=cardMetrics([58,98]);engine.table=tablePlan('box_of_nine',engine.metrics,true);
    engine.ensureCardFrontLoaded=()=>{};
    engine.isPortraitViewport=()=>true;
    const slot=nineSlot(1,engine.metrics);
    const card={slotIndex:1,state:'placed',revealed:false,mesh:new THREE.Group(),bendUniform:{value:0},
      targetPos:new THREE.Vector3(slot.x,slot.y,slot.z),targetQuat:new THREE.Quaternion(),
      prepared:{orientation:'upright',card:{id:'belline_05',correspondences:{polarity:'très_favorable'},meanings:{reversedOrIllDignified:{applicableAsReversed:true}}}}};
    engine.cards=[card];
    assert.ok(engine.revealNextPlacedCard());
    assert.equal(engine.revealNextPlacedCard(),false);
    assert.ok(engine.tableTurn);
    while(engine.tableTurn)engine.advanceTableTurn(.04);
    assert.deepEqual(events.filter(x=>x!=='foot'),['bill','flip','land','read1','coo']);
    assert.equal(card.flipping,false);assert.equal(card.revealed,true);
    assert.ok(card.mesh.position.equals(card.targetPos));
    assert.equal(engine.revealNextPlacedCard(),false);
  }finally{delete globalThis.document}
});

test('daily turn keeps the neck surface continuous through approach, lift and recovery',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),m=cardMetrics([58,98]);
    const n=bird.root.getObjectByName('Squiky.continuousPlumage').geometry.attributes.normal;
    const a=new THREE.Vector3(),b=new THREE.Vector3();
    for(let variant=0;variant<3;variant++){
      for(let frame=0;frame<=Math.ceil(TURN.end*60);frame++){
        const {pose,sideAngle}=sampleTurn(frame/60,m,variant);
        bird.applyDealPose(pose,sideAngle);
        // All meridians, including the side opposite the direction of the turn.
        for(let i=12*49;i<34*49;i++){
          const dot=a.fromBufferAttribute(n,i).dot(b.fromBufferAttribute(n,i+49));
          if(!(dot>0))assert.fail(`neck fold at variant ${variant}, frame ${frame}, vertex ${i} (dot ${dot})`);
        }
      }
    }
  }finally{delete globalThis.document}
});

test('the tail fans in one mesh, then folds from the captured pose without drift',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),viewer=new THREE.Vector3(0,.5,.94);
    const tail=bird.root.getObjectByName('Squiky.tailFeathers');
    const p=tail.geometry.attributes.position,rest=p.array.slice();
    const width=()=>new THREE.Box3().setFromBufferAttribute(p).getSize(new THREE.Vector3()).x;
    const folded=width();
    for(let i=0;i<381;i++)bird.update(1/60,viewer,null);
    const open=width();
    assert.ok(open>folded*1.22 && open<folded*1.55);
    bird.root.updateMatrixWorld(true);
    assert.ok(new THREE.Box3().setFromObject(tail,true).min.y>0);
    bird.beginDeal();
    const {pose}=sampleTurn(0,cardMetrics([58,98]));
    bird.applyDealPose({...pose,entryBlend:0});
    assert.equal(width(),open);
    bird.applyDealPose({...pose,entryBlend:.5});
    assert.ok(width()>folded && width()<open);
    bird.applyDealPose({...pose,entryBlend:1});
    assert.deepEqual(p.array,rest);
    const version=p.version;
    bird.applyDealPose(pose);
    assert.equal(p.version,version);
  }finally{delete globalThis.document}
});

import {PAINTED_HEARTH} from '../src/renderer/TableContact.ts';
test('the hearth shadow follows the head through the turn and always falls away from the hearth',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),m=cardMetrics([58,98]);
    const head=bird.root.getObjectByName('Squiky.head');
    const spill=bird.root.getObjectByName('Squiky.hearthContact');
    assert.ok(spill.isInstancedMesh && spill.count===4);
    assert.ok(!spill.castShadow&&!spill.material.depthWrite);
    const fire=new THREE.Vector3(...PAINTED_HEARTH);
    const matrix=new THREE.Matrix4(),center=new THREE.Vector3(),size=new THREE.Vector3();
    let standing=0,lowered=0;
    for(const t of [0,.5,1.3,TURN.touch,2.1,TURN.land,3.2,TURN.end]){
      const {pose,sideAngle}=sampleTurn(t,m);
      bird.applyDealPose(pose,sideAngle);
      for(let i=0;i<spill.count;i++){
        spill.getMatrixAt(i,matrix);
        matrix.premultiply(spill.matrixWorld);
        center.setFromMatrixPosition(matrix);
        assert.ok(Math.abs(center.y-CONTACT_Y)<1e-7);
        if(i!==2)continue;
        const skull=head.localToWorld(new THREE.Vector3(0,.008,.002));
        const away=skull.clone().sub(fire).setY(0).normalize();
        const offset=center.clone().sub(skull).setY(0);
        assert.ok(offset.clone().normalize().dot(away)>.999);
        size.setFromMatrixScale(matrix);
        if(t===0)standing=size.x;
        if(t===TURN.touch)lowered=size.x;
      }
    }
    assert.ok(lowered<standing*.8,'the penumbra contracts when the beak touches the card');
    bird.disposeContact();
  }finally{delete globalThis.document}
});

test('the hips follow the lifted corner without tipping the tail up or sliding the feet',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),root=bird.root;
    const tail=root.getObjectByName('Squiky.tailFeathers');
    const skin=root.getObjectByName('Squiky.continuousPlumage');
    const feet=['Squiky.leftFoot','Squiky.rightFoot'].map(name=>root.getObjectByName(name));
    const box=new THREE.Box3(),a=new THREE.Vector3(),b=new THREE.Vector3();
    const normals=skin.geometry.attributes.normal;
    for(const dims of [[58,98],[66,120],[56,89]]){
      const metrics=cardMetrics(dims);
      for(const yaw of [-.026,.026]){
        const table={position:new THREE.Vector3(-.045,cardSurfaceY(metrics.thickness),0),yaw,
          start:{root:new THREE.Vector3(-.134,.002,-.326),yaw:.78}};
        let anchors;
        for(let i=0;i<=60;i++){
          const f=sampleTurn(TURN.touch+(TURN.land-TURN.touch)*i/60,metrics,0,0,'delight',table);
          bird.applyDealPose(f.pose,f.sideAngle);
          anchors??=feet.map(foot=>foot.getWorldPosition(new THREE.Vector3()));
          feet.forEach((foot,j)=>assert.ok(foot.getWorldPosition(a).distanceTo(anchors[j])<1e-6));
          assert.ok(box.setFromObject(tail,true).max.y<.19,'tail height');
          assert.ok(box.setFromObject(skin,true).min.y>.005,'breast clears the table');
          const corner=f.corner.applyQuaternion(f.rotation).add(f.center);
          assert.ok(bird.getBillGrip().distanceTo(corner)<.0001,'bill contact');
          for(let k=12*49;k<34*49;k++){
            if(!(a.fromBufferAttribute(normals,k).dot(b.fromBufferAttribute(normals,k+49))>0))
              assert.fail('neck fold '+JSON.stringify({dims,yaw,i,k}));
          }
        }
      }
    }
  }finally{delete globalThis.document}
});

test('the feather wave changes tip direction without disturbing the roots or the face',()=>{
  installCanvasStub();
  try{
    const layer=new WhitePigeonOracle().skin.coat;
    const {roots,downs}=layer.coat;
    layer.follow(0,0);
    const rest=downs.slice(),anchors=roots.slice();
    for(const upper of [true,false]){
      layer.follow(+upper,+!upper);
      let moving=0,protectedCount=0;
      for(let i=0;i<roots.length;i+=3){
        const y=roots[i+1];
        const diff=Math.hypot(downs[i]-rest[i],downs[i+1]-rest[i+1],downs[i+2]-rest[i+2]);
        assert.ok(Number.isFinite(diff));
        if(y>.137 || (upper ? y<.034 : y>.119)){
          assert.ok(diff<1e-6);
          protectedCount++;
        }
        if((upper ? y>.105&&y<.118 : y<.034)&&diff>.1)moving++;
      }
      assert.ok(moving>20 && protectedCount>20);
      assert.deepEqual(roots,anchors);
    }
    layer.follow(0,0);
    assert.deepEqual(downs,rest);
  }finally{delete globalThis.document}
});

test('mobile inspection settles at rest and short touches never shorten camera transitions',()=>{
  const engine=new MysticSceneEngine({}, {}, {});
  engine.compactProfile=true;
  engine.inspectedCard={state:'macro'};
  const now=performance.now();
  assert.equal(engine.isMoving(now),false);
  engine.wakeMotion(800);
  engine.wakeMotion(400);
  assert.equal(engine.isMoving(now+700),true);
  assert.equal(engine.isMoving(now+900),false);
  engine.cards.push({flipping:true});
  assert.equal(engine.isMoving(now+950),true);
  engine.cards[0].flipping=false;
  assert.equal(engine.isMoving(now+1150),true);
  assert.equal(engine.isMoving(now+1400),false);
});

test('inspection from the summary keeps the reading stage and never opens hidden cards',()=>{
  const opened=[];
  const engine=new MysticSceneEngine({}, {}, {onCardInspected:i=>opened.push(i)});
  engine.alive=true;
  engine.cameraPreset='seer';
  engine.readingStageMode='synthesis';
  engine.cards=[{slotIndex:0,revealed:false,state:'placed'}, {slotIndex:1,revealed:true,state:'placed'}];
  engine.inspectCardBySlot(0);
  assert.equal(engine.inspectedCard,null);
  engine.inspectCardBySlot(1);
  assert.deepEqual(opened,[1]);
  assert.equal(engine.cameraPreset,'macro');
  assert.equal(engine.readingStageMode,'synthesis');
  assert.equal(engine.inspectedCard,engine.cards[1]);
});

test('a stretched or flapping wing never dips into the table',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),viewer=new THREE.Vector3(.36,.34,.7),v=new THREE.Vector3();
    const vanes=bird.root.getObjectsByProperty('name','Squiky.foldedWingFeathers');
    let lowest=Infinity,widest=0;
    const look=()=>{
      bird.root.updateMatrixWorld(true);
      for(const mesh of vanes){const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i+=3){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);lowest=Math.min(lowest,v.y);widest=Math.max(widest,Math.hypot(v.x-bird.root.position.x,v.z-bird.root.position.z));}}
    };
    for(let i=0;i<60*50;i++){bird.update(1/60,viewer,null);if(i%6===0)look();}
    bird.triggerJoy();
    for(let i=0;i<90;i++){bird.update(1/60,viewer,null);look();}
    assert.ok(widest>.22,'the wing really reaches out '+widest);
    assert.ok(lowest>.004,'clear of the cloth '+lowest);
  }finally{delete globalThis.document}
});

import {kernels,napAt,peckPose,seedPosition,mealDuration} from '../src/renderer/SquikyBreak.ts';

test('Squiky pecks the three grains at their real positions with both feet planted',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    bird.beginDeal();
    const feet=bird.feet.map(f=>f.group.getWorldPosition(new THREE.Vector3()));
    for(const [i,k] of kernels.entries()){
      bird.applyDealPose(peckPose(k.hit));
      assert.ok(bird.getBillGrip().distanceTo(seedPosition(i,k.hit))<.0001);
      bird.feet.forEach((f,j)=>assert.ok(f.group.getWorldPosition(new THREE.Vector3()).distanceTo(feet[j])<1e-6));
    }
    const sounds=[];
    const engine=new MysticSceneEngine({}, {playContact:(kind,pos)=>sounds.push([kind,pos])},{});
    engine.scene=new THREE.Scene();
    engine.whitePigeon=bird;
    engine.setWelcome(true);
    let ended=0;
    assert.ok(engine.offerGrains(()=>ended++));
    assert.equal(engine.offerGrains(()=>ended++),false);
    for(let i=0;i<Math.ceil(mealDuration*20);i++)engine.advanceMeal(.05);
    assert.equal(ended,1);
    assert.deepEqual(sounds,kernels.map((k,i)=>['bill',seedPosition(i,k.hit).toArray()]));
    assert.equal(engine.grains.visible,false);
    engine.offerGrains(()=>ended++);
    engine.setWelcome(false);
    assert.equal(ended,2);
    assert.equal(engine.meal,undefined);
    assert.equal(engine.grains.visible,false);
  }finally{delete globalThis.document}
});

test('one-foot naps alternate, one foot stays planted and both return on waking',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5),eye=new THREE.Vector3(0,.35,.7);
    assert.equal(napAt(19),0);
    for(const seconds of [23,68,82]){
      bird.update(.04,eye,null,'passive',napAt(seconds));
      bird.root.updateMatrixWorld(true);
      const left=footBounds(bird.root,'Squiky.leftFoot').min.y,right=footBounds(bird.root,'Squiky.rightFoot').min.y;
      assert.ok(Math.abs(Math.min(left,right))<.008);
      if(seconds===23)assert.ok(left>.035&&right<.008);
      if(seconds===68)assert.ok(right>.035&&left<.008);
      if(seconds===82)assert.ok(Math.max(left,right)<.008);
      checkFinite(bird.root);
    }
  }finally{delete globalThis.document}
});

test('feeding a sleepy bird lowers the raised foot before the first peck',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle();
    bird.update(.04,new THREE.Vector3(0,.35,.7),null,'passive',1);
    const y=()=>bird.feet[0].group.position.y;
    const high=y();
    bird.beginDeal();
    bird.applyDealPose(peckPose(0));
    assert.equal(y(),high);
    bird.applyDealPose(peckPose(.13));
    const midway=y();
    bird.applyDealPose(peckPose(.34));
    assert.ok(high>midway&&midway>y());
  }finally{delete globalThis.document}
});

import {flight,pickup,delivery,paperStart} from '../src/renderer/NestFlight.ts';
test('nest flight keeps bill contact, reaches the projected shelf and yields to play',()=>{
  installCanvasStub();
  try{
    const bird=new WhitePigeonOracle(()=>.5,true);
    const sounds=[];
    const engine=new MysticSceneEngine({}, {playContact:k=>sounds.push(k),playWingClap:()=>sounds.push('wing')},{});
    engine.scene=new THREE.Scene();
    engine.whitePigeon=bird;
    engine.camera=new THREE.PerspectiveCamera(42,.5,.02,24);
    engine.camera.position.set(0,.35,.8);
    engine.camera.lookAt(0,.1,0);engine.camera.updateMatrixWorld();
    const target=new THREE.Vector2(.32,.68);
    engine.painted={nestPoint:()=>target};
    engine.cameraPreset='seer';
    engine.setWelcome(true);
    assert.ok(engine.flyPaper());
    assert.equal(engine.flyPaper(),false);
    bird.applyDealPose(flight(pickup).pose);
    assert.ok(bird.getBillGrip().distanceTo(paperStart())<.0001);
    const paper=engine.paper;
    assert.equal(paper.geometry.attributes.position.count,36);
    for(let i=0;i<180&&engine.flightTime!==null;i++){
      engine.advanceFlight(1/30);
      const t=engine.flightTime;
      if(t>=pickup&&t<delivery)assert.ok(bird.getBillGrip().distanceTo(paper.position)<.00001);
      if(i===74){
        engine.camera.aspect=2;engine.camera.updateProjectionMatrix();target.set(.2,.72);
      }
      if(t>3.23&&t<delivery){
        const p=bird.getBillGrip().project(engine.camera);
        assert.ok(Math.hypot(p.x-target.x,p.y-target.y)<1e-5);
      }
    }
    assert.equal(engine.flightTime,null);
    assert.equal(sounds.filter(x=>x==='bill').length,2);
    assert.equal(paper.visible,false);
    assert.ok(engine.flyPaper());
    engine.advanceFlight(2.4);
    assert.equal(bird.contact.group.visible,false);
    engine.setWelcome(false);
    assert.equal(bird.contact.group.visible,true);
    assert.ok(bird.root.position.distanceTo(flight(0).pose.root)<.00001);
    assert.equal(engine.flyPaper(),false);
    assert.equal(paper.visible,false);
    engine.setWelcome(true);
    assert.ok(engine.flyPaper());
    assert.equal(engine.paper,paper);
    assert.ok(engine.offerGrains(()=>{}));
    assert.equal(engine.flightTime,null);
  }finally{delete globalThis.document}
});

test('ambient flight preserves the first nap, late landings settle and manual replay resets',t=>{
  installCanvasStub();
  try{
    let now=1000;
    t.mock.method(performance,'now',()=>now);
    const engine=new MysticSceneEngine({}, {playContact(){},playWingClap(){}},{});
    engine.scene=new THREE.Scene();
    engine.whitePigeon=new WhitePigeonOracle(()=>.5,true);
    engine.camera=new THREE.PerspectiveCamera(42,.5,.02,24);
    engine.camera.position.set(0,.35,.8);
    engine.camera.lookAt(0,.1,0);engine.camera.updateMatrixWorld();
    engine.painted={nestPoint:()=>new THREE.Vector2(.32,.68)};
    engine.cameraPreset='seer';
    engine.setWelcome(true);
    function runFlight(ambient,landing){
      assert.ok(engine.flyPaper(ambient));
      now=landing;
      for(let i=0;i<180&&engine.flightTime!==null;i++)engine.advanceFlight(1/30);
      assert.equal(engine.flightTime,null);
    }
    now=6000;
    runFlight(true,11750);
    assert.equal(engine.quietSince,1000);
    assert.equal(napAt((23000-engine.quietSince)/1000),1);
    runFlight(true,40000);
    assert.equal(engine.quietSince,22000);
    runFlight(false,50000);
    assert.equal(engine.quietSince,50000);
  }finally{delete globalThis.document}
});
