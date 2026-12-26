import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {makeWindowIvy,makeMortar,makeFireDogs} from '../src/renderer/CottageDetails.ts';
import {FIREPLACE} from '../src/renderer/CabinLighting.ts';

test('cottage props have finite normals, one opaque draw per prop and stay inside their supports',()=>{
  const meshes=[makeWindowIvy(),makeMortar(),makeFireDogs()];
  for(const mesh of meshes){
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
    assert.equal(mesh.geometry.groups.length,0);
    assert.ok(!mesh.material.transparent&&!mesh.castShadow);
  }
  const [ivy,mortar,iron]=meshes.map(m=>new THREE.Box3().setFromObject(m));
  assert.ok(ivy.max.z< -1.35 && ivy.min.x> -1.0);
  assert.ok(Math.abs(mortar.min.y-.146)<.00001 && mortar.max.y<.366);
  assert.ok(iron.max.x<FIREPLACE.openingRadius && iron.min.x> -FIREPLACE.openingRadius);
  assert.ok(iron.max.y<FIREPLACE.springY && iron.min.y>=.129);
});
