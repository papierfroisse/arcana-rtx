/**
 * CPU diagnostic for the actual procedural rig, independent of WebGPU.
 * node tools/export_squiky_geometry.mjs /tmp/squiky-geometry
 * Outputs mesh samples with exact world-space vertices. Optional --maps adds
 * CPU-readable material textures and UVs (canvas maps are not exported).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import {WhitePigeonOracle} from '../src/renderer/WhitePigeonOracle.ts';
import {sampleGait} from '../src/renderer/SquikyGait.ts';
import {buildCardGeometry} from '../src/renderer/CardGeometry.ts';
import {cardMetrics,cardSurfaceY,stackLayerY,NINE_STACK,nineSlot} from '../src/renderer/TableLayout.ts';
import {SquikyDeal,cardGripLocal,cardRotationForYaw,gripForCard} from '../src/renderer/SquikyDeal.ts';
import {SQUIKY_PERCH} from '../src/renderer/SquikyMotion.ts';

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
function serialize(object,offset,canonicalYaw=0){
  const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),canonicalYaw);
  object.updateMatrixWorld(true);
  const items=[],writtenMaps=new Set();
  object.traverse(o=>{
    if(!o.isMesh||!o.visible||o.geometry.type==='PlaneGeometry')return;
    if(Array.isArray(o.material))throw new Error('Compound diagnostic material');
    const g=o.geometry,pp=g.attributes.position,nn=g.attributes.normal;
    const positions=[],normals=[],normalMatrix=new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    for(let i=0;i<pp.count;i++){
      positions.push(...new THREE.Vector3().fromBufferAttribute(pp,i).applyMatrix4(o.matrixWorld).sub(offset).applyQuaternion(rotation).toArray());
      normals.push(...new THREE.Vector3().fromBufferAttribute(nn,i).applyMatrix3(normalMatrix).normalize().applyQuaternion(rotation).toArray());
    }
    const index=g.index?Array.from(g.index.array):Array.from({length:pp.count},(_,i)=>i);
    const item={name:o.name||g.type,positions,normals,index,color:o.material.color?.toArray()??[1,1,1],
      roughness:o.material.roughness??.7,metalness:o.material.metalness??0,
      sheen:o.material.sheen??0,sheenRoughness:o.material.sheenRoughness??.5,
      sheenColor:o.material.sheenColor?.toArray()??[1,1,1],
      clearcoat:o.material.clearcoat??0,clearcoatRoughness:o.material.clearcoatRoughness??.2,
      emissive:o.material.isMeshBasicMaterial,
      vertexColors:o.material.vertexColors?Array.from(g.attributes.color?.array??[]):null};
    if(process.argv.includes('--maps')&&g.attributes.uv&&o.material.map?.isDataTexture){
      item.uvs=Array.from(g.attributes.uv.array);
      item.maps={};
      for(const field of ['map','normalMap','roughnessMap']){
        const t=o.material[field];if(!t?.isDataTexture)continue;
        const id=t.uuid;
        item.maps[field]={id};
        if(!writtenMaps.has(id)){
          item.maps[field].pixels=Buffer.from(t.image.data).toString('base64');
          item.maps[field].width=t.image.width;item.maps[field].height=t.image.height;
          item.maps[field].srgb=t.colorSpace===THREE.SRGBColorSpace;
          writtenMaps.add(id);
        }
      }
      item.normalScale=o.material.normalScale?.x??1;
    }
    items.push(item);
  });
  return items;
}
// Front three-quarter portrait in a reproducible neutral idle frame.
if(process.argv.includes('--portrait')){
  const bird=new WhitePigeonOracle(()=>.5),scene=new THREE.Group();
  scene.add(bird.root);
  const target=new THREE.Vector3(SQUIKY_PERCH.x+Math.sin(SQUIKY_PERCH.yaw)*.65,.23,
    SQUIKY_PERCH.z+Math.cos(SQUIKY_PERCH.yaw)*.65);
  for(let i=0;i<60;i++)bird.update(1/60,target,null);
  const data=serialize(scene,new THREE.Vector3(bird.root.position.x,0,bird.root.position.z),.72-bird.root.rotation.y);
  await fs.writeFile(path.join(out,'portrait.json'),JSON.stringify(data));
}else if(process.argv.includes('--expressions')){
  const slot=nineSlot(1,metrics);
  const target=new THREE.Vector3(slot.x,slot.y,slot.z);
  for(const name of ['rest','study','delight','preen']){
    const bird=new WhitePigeonOracle(()=>.5),scene=new THREE.Group();
    scene.add(bird.root);
    const step=(seconds,focus=null,mode='live')=>{
      for(let i=0;i<Math.round(seconds*60);i++)bird.update(1/60,viewer,focus,mode);
    };
    step(.9);
    if(name==='study'){bird.triggerCardStudy(target);step(.49,target,'passive');}
    if(name==='delight'){bird.triggerCardReveal(target,true);step(.53,target,'passive');}
    if(name==='preen')step(27.9-.9); // second, opposite-side groom
    if(name==='study'||name==='delight'){
      const card=new THREE.Mesh(buildCardGeometry(metrics),new THREE.MeshStandardMaterial({color:'#bfa782',roughness:.8}));
      card.name='Observed card';card.position.copy(target);card.rotation.y=slot.yaw;scene.add(card);
    }
    const filename=path.join(out,'expression-'+name+'.json');
    const data=serialize(scene,new THREE.Vector3(bird.root.position.x,0,bird.root.position.z),.72-bird.root.rotation.y);
    await fs.writeFile(filename,JSON.stringify(data));
    console.log(name,data.length,'meshes',filename);
  }
}else if(process.argv.includes('--deal')){
  const pile=new THREE.Vector3(NINE_STACK.x,stackLayerY(40,metrics.thickness),NINE_STACK.z);
  const slot=nineSlot(8,metrics),target=new THREE.Vector3(slot.x,slot.y,slot.z);
  const sr=cardRotationForYaw(NINE_STACK.yaw),dr=cardRotationForYaw(slot.yaw);
  const start=new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
  const plan=new SquikyDeal(start,SQUIKY_PERCH.yaw,gripForCard(pile,sr,metrics.height),NINE_STACK.yaw,
    gripForCard(target,dr,metrics.height),slot.yaw,false,metrics.height);
  const samples=new Map();
  for(let t=0;t<plan.duration;t+=.001){
    const p=plan.sample(t);
    if(p.phase==='peel'&&p.cardPitch>.085&&!samples.has('peel'))samples.set('peel',p);
    if(p.phase==='carry'&&p.walk>.95&&!samples.has('transport'))samples.set('transport',p);
    if(p.phase==='settle'&&p.cardPitch>.075&&!samples.has('settle'))samples.set('settle',p);
    if(p.phase==='check'&&Math.abs(p.lookYaw)>.105&&!samples.has('check'))samples.set('check',p);
  }
  for(const [name,pose] of samples){
    const bird=new WhitePigeonOracle(),scene=new THREE.Group();
    scene.add(bird.root);bird.applyDealPose(pose);
    const card=new THREE.Mesh(buildCardGeometry(metrics),new THREE.MeshStandardMaterial({color:'#394a4e',roughness:.8}));
    card.name='Physical dealt card';
    if(pose.placed){
      card.position.copy(target);card.quaternion.copy(dr);
    }else if(pose.attached){
      card.quaternion.copy(cardRotationForYaw(pose.yaw,pose.cardPitch??0));
      card.position.copy(bird.getBillGrip()).sub(cardGripLocal(metrics.height).applyQuaternion(card.quaternion));
    }else{card.position.copy(pile);card.quaternion.copy(sr);}
    scene.add(card);
    if(name==='peel'){
      // Exact upper surface of the remaining pile, simplified into 8
      // solid layers for a lightweight visual contact diagnostic.
      const cloth=.0015,top=pile.y-metrics.thickness*.5-.000035,h=(top-cloth)/8;
      const mat=new THREE.MeshStandardMaterial({color:'#947653',roughness:.9});
      for(let j=0;j<8;j++){
        const layer=new THREE.Mesh(new THREE.BoxGeometry(metrics.width,h-.00015,metrics.height),mat);
        layer.position.set(pile.x,cloth+h*(j+.5),pile.z);layer.rotation.y=NINE_STACK.yaw;
        scene.add(layer);
      }
    }
    const filename=path.join(out,'deal-'+name+'.json');
    const data=serialize(scene,new THREE.Vector3(pose.root.x,0,pose.root.z),.72-pose.yaw);
    await fs.writeFile(filename,JSON.stringify(data));
    console.log(name,data.length,'meshes',filename);
  }
  if(samples.size!==4)throw new Error('Missing choreography sample');
}else for(const state of ['idle','walk','grasp','carry']){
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
