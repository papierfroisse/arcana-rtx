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

import {CONTACT_Y,TOE_CONTACT_Y,cardContactShrink,contactAlpha,footContactAtLift,PIGEON_DIGITS} from '../src/renderer/TableContact.ts';
import {CARD_CLEARANCE} from '../src/renderer/TableLayout.ts';
test('contact layer lies above the linen but below both faces of the thinnest card',()=>{
  assert.ok(CONTACT_Y>CLOTH_SURFACE&&TOE_CONTACT_Y>CONTACT_Y);
  assert.ok(TOE_CONTACT_Y<CLOTH_SURFACE+CARD_CLEARANCE);
  assert.equal(cardContactShrink(0),1);assert.equal(cardContactShrink(.018),0);
  let previous=1;
  for(let h=0;h<=.025;h+=.0001){const next=cardContactShrink(h);assert.ok(next<=previous&&next>=0);previous=next;}
});
test('contact masks are soft at the edges, have actual toe lobes, and fade on lift',()=>{
  for(const kind of ['body','foot'])for(let i=0;i<=100;i++){
    assert.equal(contactAlpha(kind,0,i/100),0);assert.equal(contactAlpha(kind,1,i/100),0);
    assert.equal(contactAlpha(kind,i/100,0),0);assert.equal(contactAlpha(kind,i/100,1),0);
  }
  for(const [angle,L] of PIGEON_DIGITS){
    const x=Math.sin(angle)*L*.82,z=Math.cos(angle)*L*.82;
    assert.ok(contactAlpha('foot',.5+x/.069,.5-(z-.006)/.09)>.6);
  }
  assert.ok(contactAlpha('body',.5,.5)>.4&&contactAlpha('body',.82,.82)<.05);
  const grounded=footContactAtLift(0),lifted=footContactAtLift(.014);
  assert.ok(lifted.opacity<grounded.opacity*.25&&lifted.spread>grounded.spread);
});
