import * as THREE from 'three/webgpu';
import {CARD_CLEARANCE,CLOTH_SURFACE} from './TableLayout.ts';

// Keep this entire layer UNDER the lowest possible paper surface. A decal
// above the card used to darken its illustration instead of the linen.
export const CONTACT_Y=CLOTH_SURFACE+CARD_CLEARANCE*.4;
export const TOE_CONTACT_Y=CLOTH_SURFACE+CARD_CLEARANCE*.65;
/** No abrupt disappearance when a physical card lifts or lands. */
export const cardContactShrink=(lift:number)=>1-THREE.MathUtils.smoothstep(lift,.001,.018);

// Same metric toe rays used to build the actual foot geometry.
export const PIGEON_DIGITS=[[-.62,.023],[0,.028],[.62,.023],[Math.PI-.3,.017]] as const;
const SIZE=96;
const FOOT_WIDTH=.069,FOOT_DEPTH=.090,FOOT_CENTER_Z=.006;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function segmentDistance(x:number,z:number,ex:number,ez:number):number{
  const t=clamp((x*ex+z*ez)/(ex*ex+ez*ez));
  return Math.hypot(x-ex*t,z-ez*t);
}

/** Occlusion only: the window already provides the directed cast shadow.
 * Both maps have deliberately transparent borders and smooth penumbrae. */
export function contactAlpha(kind:'body'|'foot',u:number,v:number):number{
  const edge=THREE.MathUtils.smoothstep(Math.min(u,1-u,v,1-v),0,.085);
  if(kind==='body'){
    const x=(u-.5)*2,z=(v-.5)*2,r=x*x+z*z;
    // Dense under the breast, diffuse beneath the lighter rump.
    const chest=x*x+(z-.19)**2;
    return (.38*Math.exp(-3.9*r)+.26*Math.exp(-6*chest))*edge;
  }
  const x=(u-.5)*FOOT_WIDTH,z=(.5-v)*FOOT_DEPTH+FOOT_CENTER_Z;
  // Palm + individual digits, including the rear-facing hallux.
  let a=.86*Math.exp(-((x/.0052)**2+(z/.0064)**2));
  for(const [angle,length] of PIGEON_DIGITS){
    const L=length+.0038,d=segmentDistance(x,z,Math.sin(angle)*L,Math.cos(angle)*L);
    // Tighter core under each toe with a low, broad penumbra.
    a=Math.max(a,.69*Math.exp(-((d/.0028)**2))+.18*Math.exp(-((d/.007)**2)));
  }
  return a*edge;
}

function makeContactTexture(kind:'body'|'foot'):THREE.DataTexture{
  const data=new Uint8Array(SIZE*SIZE*4);
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const i=(y*SIZE+x)*4;
    data.set([255,255,255,Math.round(255*contactAlpha(kind,x/(SIZE-1),y/(SIZE-1)))],i);
  }
  const t=new THREE.DataTexture(data,SIZE,SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.colorSpace=THREE.NoColorSpace;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}

/** A lifted foot loses its tight contact and its penumbra grows; the actual
 * window shadow still follows the moving geometry. Values are in metres. */
export function footContactAtLift(lift:number):{opacity:number;spread:number}{
  const l=Math.max(0,lift);
  return {opacity:.72*Math.exp(-l/.0085),spread:1+Math.min(1.0,l/.022)*.65};
}

/** Four inexpensive horizontal decals on the real cloth, anchored to the
 * animated torso and world-planted feet. No extra light, shadow-camera pass
 * or screen-space dependency. Root only has yaw and a uniform scale. */
export class PigeonContactRig{
  readonly group=new THREE.Group();
  private readonly body:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicNodeMaterial>;
  private readonly bill:typeof this.body;
  private readonly feet:[typeof this.body,typeof this.body];
  private readonly bodyTexture=makeContactTexture('body');
  private readonly footTexture=makeContactTexture('foot');
  private readonly geometry=new THREE.PlaneGeometry(1,1);
  private readonly center=new THREE.Vector3();
  private readonly forward=new THREE.Vector3();
  constructor(){
    this.group.name='Squiky.contactShadows';
    this.geometry.rotateX(-Math.PI/2);
    const create=(name:string,map:THREE.Texture)=>{
      const m=new THREE.Mesh(this.geometry,new THREE.MeshBasicNodeMaterial({
        color:'#100b07',map,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
      }));
      m.name=name;m.castShadow=false;m.receiveShadow=false;m.renderOrder=-2;
      this.group.add(m);return m;
    };
    this.body=create('Squiky.bodyContact',this.bodyTexture);
    this.bill=create('Squiky.billContact',this.bodyTexture);
    this.feet=[create('Squiky.leftContact',this.footTexture),create('Squiky.rightContact',this.footTexture)];
  }
  update(root:THREE.Group,torso:THREE.Group,feet:readonly [THREE.Group,THREE.Group],neutralY:number,grip:THREE.Object3D):void{
    const scale=root.scale.x;
    const ground=(CONTACT_Y-root.position.y)/scale,toeGround=(TOE_CONTACT_Y-root.position.y)/scale;
    torso.updateMatrix();
    this.center.set(0,.048,-.020).applyMatrix4(torso.matrix);
    this.forward.set(0,0,1).applyQuaternion(torso.quaternion);
    this.body.position.set(this.center.x,ground,this.center.z);
    this.body.rotation.y=Math.atan2(this.forward.x,this.forward.z);
    // A crouching bird blocks more of the ambient light near the floor.
    const proximity=1-THREE.MathUtils.smoothstep(this.center.y,.053,.105);
    this.body.scale.set(.220-.023*proximity,1,.265-.025*proximity);
    this.body.material.opacity=.78+.20*proximity;
    // Resolve the actual bill in root space, including head roll and neck flexion.
    this.center.set(0,0,0);
    for(let part:THREE.Object3D|null=grip;part&&part!==root;part=part.parent){
      part.updateMatrix();
      this.center.applyMatrix4(part.matrix);
    }
    const lift=Math.max(0,(this.center.y-ground)*scale);
    const near=1-THREE.MathUtils.smoothstep(lift,0,.115);
    this.bill.visible=near>0;
    this.bill.position.set(this.center.x,ground,this.center.z);
    this.bill.scale.set(.066+.13*(1-near),1,.082+.13*(1-near));
    this.bill.material.opacity=.92*near;
    for(let i=0;i<2;i++){
      const foot=feet[i]!,shadow=this.feet[i]!;
      const {opacity,spread}=footContactAtLift((foot.position.y-neutralY)*scale);
      shadow.position.set(foot.position.x+Math.sin(foot.rotation.y)*FOOT_CENTER_Z,toeGround,
        foot.position.z+Math.cos(foot.rotation.y)*FOOT_CENTER_Z);
      shadow.rotation.y=foot.rotation.y;
      shadow.scale.set(FOOT_WIDTH*spread,1,FOOT_DEPTH*spread);
      shadow.material.opacity=opacity;
    }
  }
  dispose():void{
    this.geometry.dispose();this.bodyTexture.dispose();this.footTexture.dispose();
    this.bill.material.dispose();this.body.material.dispose();for(const f of this.feet)f.material.dispose();
  }
}
