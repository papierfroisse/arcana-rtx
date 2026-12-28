/**
 * Comparison studio: the owner's photos of the real Squiky on top, the model
 * from the same angles below, in soft daylight and then in the cabin light.
 * Development only: `npx vite`, then /tools/studio/index.html. Never built.
 */
import * as THREE from 'three/webgpu';
import {WhitePigeonOracle} from '../../src/renderer/WhitePigeonOracle.ts';
import {createMysticSalonEnvironment} from '../../src/renderer/ProceduralHDRI.ts';
import {CABIN_LOOK} from '../../src/renderer/CabinLighting.ts';

const W=460,H=500,grid=document.querySelector('#g')!;
const params=new URLSearchParams(location.search);
const zoom=Number(params.get('zoom')??1);
/** `?tete` frames the head only, with the same crop on each photo. */
const head=params.has('tete');
const renderer=new THREE.WebGPURenderer({antialias:true,forceWebGL:params.has('gl')});
renderer.setPixelRatio(2);renderer.setSize(W,H);
renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=CABIN_LOOK.exposure;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
await renderer.init();
const env=await createMysticSalonEnvironment(renderer,false);

type V3=[number,number,number];
type View={eye:V3;look:V3;fov:number;yaw:number;photo?:string;crop?:V3};
const views:View[]=[
  {eye:[0,.13,1],look:[0,.125,0],fov:17,yaw:0,photo:'media_1798217190034_d3887091.png',crop:[.52,.17,.36]},
  {eye:[-.95,.17,.22],look:[0,.12,-.01],fov:18,yaw:0,photo:'media_1798217239739_4e22c4c9.jpg',crop:[.80,.22,.30]},
  {eye:[.42,.2,.9],look:[0,.12,0],fov:18,yaw:0,photo:'media_1798217258500_34a16149.jpg',crop:[.59,.27,.36]},
  {eye:[.1,.42,1.15],look:[0,.11,0],fov:17,yaw:.25},
];
function makeScene(cabin:boolean){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(cabin?'#2a1d14':'#9a968f');
  scene.environment=env;scene.environmentIntensity=cabin?CABIN_LOOK.environmentIntensity:.5;
  const bird=new WhitePigeonOracle(()=>.5);
  bird.root.position.set(0,0,0);scene.add(bird.root);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(4,4),new THREE.MeshStandardNodeMaterial({color:cabin?'#4a4230':'#6d655c',roughness:1}));
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  if(cabin){
    // Same rig as PaintedRefuge, relative to the perch.
    const o=new THREE.Vector3(.134,0,.326);
    const window=new THREE.SpotLight('#B9D4EE',7.2,5.5,.42,.8,1.55);
    window.position.set(-.80,1.95,-1.35).add(o);window.target.position.set(-.05,0,-.03).add(o);
    window.castShadow=true;window.shadow.mapSize.setScalar(320);window.shadow.camera.near=.4;window.shadow.camera.far=4;
    window.shadow.bias=-.0002;window.shadow.normalBias=.0011;window.shadow.radius=5;
    const hearth=new THREE.SpotLight('#FF9A4E',7.8,4.2,.8,.9,1.7);
    hearth.position.set(1.15,.42,-.75).add(o);hearth.target.position.set(-.08,.06,-.08).add(o);
    const candle=new THREE.PointLight('#FFBD73',.42,1.3,1.78);candle.position.set(-.42,.132,-.25).add(o);
    const fill=new THREE.DirectionalLight(CABIN_LOOK.bounce.color,CABIN_LOOK.bounce.intensity);fill.position.set(...CABIN_LOOK.bounce.position);
    scene.add(window,window.target,hearth,hearth.target,candle,fill,new THREE.HemisphereLight(CABIN_LOOK.sky,CABIN_LOOK.ground,CABIN_LOOK.hemisphere));
  }else{
    const key=new THREE.DirectionalLight('#fff4e6',1.5);key.position.set(-.5,1.2,.7);key.castShadow=true;
    key.shadow.mapSize.setScalar(512);Object.assign(key.shadow.camera,{left:-.3,right:.3,top:.35,bottom:-.2,near:.1,far:3});key.shadow.radius=6;key.shadow.normalBias=.002;
    scene.add(key,new THREE.HemisphereLight('#e9edf2','#6b625a',1.5));
  }
  return {scene,bird};
}
for(const v of views){
  if(head){
    const c=document.createElement('canvas');c.width=W*2;c.height=H*2;grid.append(c);
    if(v.photo&&v.crop){
      const i=new Image();i.src='/docs/references/'+v.photo;await i.decode();
      const w=i.width*v.crop[2],h=w*H/W;
      c.getContext('2d')!.drawImage(i,i.width*v.crop[0]-w/2,i.height*v.crop[1]-h/2,w,h,0,0,W*2,H*2);
    }
  }else if(v.photo){const i=new Image();i.src='/docs/references/'+v.photo;grid.append(i);}
  else grid.append(document.createElement('canvas'));
}
const camera=new THREE.PerspectiveCamera(18,W/H,.02,10);
const viewer=new THREE.Vector3(0,.2,1);
for(const cabin of [false,true]){
  const {scene,bird}=makeScene(cabin);
  for(const v of views){
    bird.root.rotation.y=v.yaw;
    // `?penche` holds the bird at the paper, where the neck folds the most.
    if(params.has('penche'))bird.applyDealPose({phase:'place',root:new THREE.Vector3(0,.002,0),yaw:v.yaw,forward:Number(params.get('av')||.165),
      gripY:Number(params.get('penche')||.003),jaw:0,walk:0,distance:0,attached:true,placed:false,done:false});
    else if(params.has('ailes')){
      // `?ailes=.34` holds the big wing beat at that many seconds.
      bird.resetAttention();bird.triggerSweep();
      for(let t=0;t<Number(params.get('ailes')||.34);t+=1/120)bird.update(1/120,viewer,null);
      bird.root.position.set(0,0,0);
    }else bird.update(1/60,viewer,null,'passive');
    if(params.has('nu'))bird.root.getObjectByName('Squiky.softCoat')!.visible=false;
    camera.fov=head?7:params.has('penche')?24:params.has('ailes')?32:v.fov/zoom;camera.updateProjectionMatrix();
    camera.position.set(...v.eye);
    const look=new THREE.Vector3(...v.look);if(params.has('penche'))look.set(0,.08,.05);else if(head)look.set(0,.212,.045);else if(zoom>1)look.y+=.055;
    camera.lookAt(look);
    await renderer.renderAsync(scene,camera);
    const c=document.createElement('canvas');c.width=W*2;c.height=H*2;
    c.getContext('2d')!.drawImage(renderer.domElement,0,0);grid.append(c);
  }
}
document.body.dataset.done=(renderer.backend as {isWebGPUBackend?:boolean}).isWebGPUBackend?'webgpu':'webgl';
