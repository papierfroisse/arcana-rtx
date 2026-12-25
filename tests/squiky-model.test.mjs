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
test('real Squiky geometry has finite vertices, fixed planted feet and a moving head',()=>{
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
    for(let i=0;i<positions.count;i++){if(originalPlumage[i*3+1]<.109){
      assert.deepEqual(positions.array.slice(i*3,i*3+3),originalPlumage.slice(i*3,i*3+3));
    }}
    assert.ok(footBounds(root,'Squiky.leftFoot').equals(left));
    assert.ok(footBounds(root,'Squiky.rightFoot').equals(right));
  } finally {delete globalThis.document;}
});
