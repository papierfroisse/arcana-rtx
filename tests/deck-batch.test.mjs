import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {DeckBatch} from '../src/renderer/DeckBatch.ts';
import {buildCardGeometry} from '../src/renderer/CardGeometry.ts';

test('53 backs share three groups, remaining individually pickable and leaving the batch on draw',()=>{
  const geometry=buildCardGeometry({width:.058,height:.098,thickness:.00035});
  const edge=new THREE.MeshBasicMaterial(),back=new THREE.MeshBasicMaterial();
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
  assert.equal(batch.mesh.count,48);assert.ok(cards.slice(48).every(c=>c.mesh.visible));
  const m=new THREE.Matrix4();batch.mesh.getMatrixAt(47,m);
  assert.ok(Math.abs(m.elements[13]-47*.0004)<1e-8);
  batch.dispose();assert.equal(batch.mesh.parent,null);
});
