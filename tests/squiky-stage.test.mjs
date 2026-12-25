import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildLinenRunnerGeometry,runnerSample} from '../src/renderer/LinenRunner.ts';
import {buildCardGeometry,cardCornerRadius} from '../src/renderer/CardGeometry.ts';
import {cardMetrics,nineSlot,CLOTH_SURFACE} from '../src/renderer/TableLayout.ts';

test('linen has nonuniform folded edges and a perfectly flat deal surface',()=>{
  const geometry=buildLinenRunnerGeometry();
  const positions=geometry.attributes.position;
  assert.ok(positions.count<6000,'avoid unbounded mobile mesh');
  assert.ok(positions.array.every(Number.isFinite));
  let crest=0;
  for(let i=0;i<positions.count;i++)crest=Math.max(crest,positions.getY(i));
  assert.ok(crest>CLOTH_SURFACE+.004,'actual geometry folds');
  for(const mm of [[58,98],[66,120],[56,89]]){
    const m=cardMetrics(mm);
    for(let i=0;i<9;i++){
      const s=nineSlot(i,m);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const v=new THREE.Vector3(sx*m.width/2,0,sz*m.height/2)
          .applyAxisAngle(new THREE.Vector3(0,1,0),s.yaw).add(new THREE.Vector3(s.x,0,s.z));
        assert.ok(Math.abs(runnerSample(v.x/.52,(v.z+.01)/.39).y-CLOTH_SURFACE)<1e-8,'card corner on wrinkle');
      }
    }
  }
  // Deck and the contact path are protected from the dramatic edge folds.
  for(let x=-.385;x<=.29;x+=.01)for(let z=-.355;z<=.22;z+=.01)
    assert.ok(Math.abs(runnerSample(x/.52,(z+.01)/.39).y-CLOTH_SURFACE)<1e-8);
});
test('rounded cards keep physical thickness, smooth corner radius and separate face UVs',()=>{
  for(const mm of [[58,98],[66,120],[56,89]]){
    const m=cardMetrics(mm),g=buildCardGeometry(m);
    const p=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal,r=cardCornerRadius(m.width);
    assert.ok(p.count<1800,'reasonable subdivisions for mobile');
    assert.ok(p.array.every(Number.isFinite));
    const box=g.boundingBox;
    assert.ok(Math.abs(box.max.x-box.min.x-m.width)<1e-7);
    assert.ok(Math.abs(box.max.z-box.min.z-m.height)<1e-7);
    assert.ok(Math.abs(box.max.y-box.min.y-m.thickness)<1e-8);
    assert.deepEqual(g.groups.map(g=>g.materialIndex),[2,3,0]);
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),z=Math.abs(p.getZ(i));
      if(x>m.width/2-r&&z>m.height/2-r)
        assert.ok(Math.hypot(x-(m.width/2-r),z-(m.height/2-r))<=r+1e-7);
      if(Math.abs(n.getY(i))>.99)
        assert.ok(Math.abs(uv.getY(i)-(.5-Math.sign(n.getY(i))*p.getZ(i)/m.height))<1e-6);
    }
  }
});
