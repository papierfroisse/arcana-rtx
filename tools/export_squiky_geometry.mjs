/**
 * CPU diagnostic for the actual procedural rig, independent of WebGPU.
 * node tools/export_squiky_geometry.mjs /tmp/squiky-geometry
 * Outputs mesh samples with exact world-space vertices, no renderer textures.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import {WhitePigeonOracle} from '../src/renderer/WhitePigeonOracle.ts';
import {sampleGait} from '../src/renderer/SquikyGait.ts';
import {buildCardGeometry} from '../src/renderer/CardGeometry.ts';
import {cardMetrics,cardSurfaceY} from '../src/renderer/TableLayout.ts';
import {cardGripLocal,cardRotationForYaw} from '../src/renderer/SquikyDeal.ts';

const out=path.resolve(process.argv[2]??'/tmp/squiky-geometry');
await fs.mkdir(out,{recursive:true});
const gradient={addColorStop(){}};
const context={createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,
  fillRect(){},beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},
  quadraticCurveTo(){},clip(){},save(){},restore(){}};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
const root=new THREE.Vector3(0,.002,0),yaw=.72;
const viewer=new THREE.Vector3(.36,.34,.7);
const metrics=cardMetrics([58,98]);
function serialize(object,offset){
  object.updateMatrixWorld(true);
  const items=[];
  object.traverse(o=>{
    if(!o.isMesh||!o.visible||o.geometry.type==='PlaneGeometry')return;
    if(Array.isArray(o.material))throw new Error('Compound diagnostic material');
    const g=o.geometry,pp=g.attributes.position,nn=g.attributes.normal;
    const positions=[],normals=[],normalMatrix=new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    for(let i=0;i<pp.count;i++){
      positions.push(...new THREE.Vector3().fromBufferAttribute(pp,i).applyMatrix4(o.matrixWorld).sub(offset).toArray());
      normals.push(...new THREE.Vector3().fromBufferAttribute(nn,i).applyMatrix3(normalMatrix).normalize().toArray());
    }
    const index=g.index?Array.from(g.index.array):Array.from({length:pp.count},(_,i)=>i);
    items.push({name:o.name||g.type,positions,normals,index,color:o.material.color?.toArray()??[1,1,1],
      roughness:o.material.roughness??.7,emissive:o.material.isMeshBasicMaterial,
      vertexColors:o.material.vertexColors?Array.from(g.attributes.color?.array??[]):null});
  });
  return items;
}
for(const state of ['idle','walk','grasp','carry']){
  const bird=new WhitePigeonOracle();
  const scene=new THREE.Group();scene.add(bird.root);
  let poseRoot=root.clone();
  if(state==='idle'){
    for(let i=0;i<60;i++)bird.update(1/60,viewer,null);
    bird.root.position.copy(root);bird.root.rotation.y=yaw;
  }else{
    const walking=state==='walk';
    let gait;
    if(walking){
      const a={root,yaw},b={root:root.clone().add(new THREE.Vector3(.07,0,.07)),yaw:yaw+.2};
      gait=sampleGait(a,b,.30);poseRoot=a.root.clone().lerp(b.root,.30);
    }
    bird.applyDealPose({phase:state==='grasp'?'grasp':state==='walk'?'approach':'carry',
      root:poseRoot,yaw:walking?yaw+.06:yaw,
      forward:state==='grasp'?.147:.128,gripY:state==='grasp'?cardSurfaceY(metrics.thickness):.155,
      jaw:0,walk:gait?.activity??0,distance:.03,attached:state!=='walk',placed:false,done:false,
      feet:gait?.feet,gaitPhase:gait?.phase});
    if(state==='grasp'||state==='carry'){
      const card=new THREE.Mesh(buildCardGeometry(metrics),
        new THREE.MeshStandardMaterial({color:'#394a4e',roughness:.8}));
      card.quaternion.copy(cardRotationForYaw(yaw,state==='carry'?.19:0));
      card.position.copy(bird.getBillGrip()).sub(cardGripLocal(metrics.height).applyQuaternion(card.quaternion));
      card.name='Diagnostic card';scene.add(card);
    }
  }
  // Export only visible geometry. The pose is centred by the root position
  // so the identical framing can be used for all Blender comparisons.
  const data=serialize(scene,new THREE.Vector3(poseRoot.x,0,poseRoot.z));
  const filename=path.join(out,state+'.json');
  await fs.writeFile(filename,JSON.stringify(data));
  console.log(state,data.length,'meshes',filename);
}
