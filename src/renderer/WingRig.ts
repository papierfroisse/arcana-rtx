/**
 * The skeleton of one wing. The very feathers that lie folded on the flank
 * slide out and fan open: nothing is swapped or hidden. Each vane is carried
 * rigidly by its own quill, the quills by an arm that leaves the body, and the
 * hand bends at the wrist. Costs nothing while the wing is folded.
 */
import * as THREE from 'three/webgpu';

export interface Quill {
  /** Vertices of this feather in the merged vane geometry. */
  first:number;count:number;
  /** Folded, in the wing's frame: root, axis towards the tip, upper face. */
  root:THREE.Vector3;axis:THREE.Vector3;face:THREE.Vector3;
  /** Open, on the span: x outwards, z forwards, angle 0 along the span. */
  open:{x:number;y:number;z:number;angle:number;length:number;width:number};
  /** 0 close to the body, 1 on the hand: it unfolds later. */
  hand:number;
}
/** Shoulder joint of the open wing in the body's frame, and the wrist on the span. */
const SHOULDER={x:.030,y:.086,z:.020},WRIST=.066;
const UP=new THREE.Vector3(0,1,0),FORWARD=new THREE.Vector3(0,0,1),ONE=new THREE.Vector3(1,1,1);
const frame=(axis:THREE.Vector3,face:THREE.Vector3)=>{
  const n=face.clone().addScaledVector(axis,-face.dot(axis)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(axis,n,axis.clone().cross(n)));
};
const ease=(t:number)=>{const k=Math.min(1,Math.max(0,t));return k*k*(3-2*k);};

export class WingRig {
  private readonly local:Float32Array;
  private readonly restPosition:Float32Array;
  private readonly restNormal:Float32Array;
  private readonly bones:{quill:Quill;folded:THREE.Quaternion;spread:THREE.Quaternion;at:THREE.Vector3}[];
  private readonly armSpread:THREE.Quaternion;
  /** What the wing is doing now, for whoever has to fold it from there. */
  public readonly now={open:0,lift:0,tip:0,back:0};
  private folded=true;
  private readonly group:THREE.Group;
  private readonly vanes:THREE.Mesh;
  private readonly arm:THREE.Group;
  private readonly side:number;

  constructor(side:-1|1,group:THREE.Group,vanes:THREE.Mesh,arm:THREE.Group,quills:readonly Quill[]){
    this.side=side;this.group=group;this.vanes=vanes;this.arm=arm;
    const position=vanes.geometry.getAttribute('position') as THREE.BufferAttribute,normal=vanes.geometry.getAttribute('normal') as THREE.BufferAttribute;
    this.restPosition=Float32Array.from(position.array);this.restNormal=Float32Array.from(normal.array);
    // Positions and normals of every vane, seen from its own quill.
    this.local=new Float32Array(position.count*6);
    const v=new THREE.Vector3();
    this.bones=quills.map(quill=>{
      const folded=frame(quill.axis,quill.face),back=folded.clone().invert(),o=quill.open;
      for(let i=quill.first;i<quill.first+quill.count;i++){
        v.fromBufferAttribute(position,i).sub(quill.root).applyQuaternion(back).toArray(this.local,i*6);
        v.fromBufferAttribute(normal,i).applyQuaternion(back).toArray(this.local,i*6+3);
      }
      return {quill,folded,spread:frame(new THREE.Vector3(side*Math.cos(o.angle),0,-Math.sin(o.angle)),UP),at:new THREE.Vector3(side*o.x,o.y,o.z)};
    });
    // The shoulder muscle turns the same way: its tail end becomes the wrist.
    const from=frame(new THREE.Vector3(0,0,-1),new THREE.Vector3(side,0,0));
    this.armSpread=frame(new THREE.Vector3(side,0,-.10).normalize(),UP).multiply(from.invert());
    vanes.frustumCulled=false;
    arm.traverse(o=>{o.frustumCulled=false;});
  }

  /** open 0..1 unfolds, lift 0..1 raises the arm, tip is the trailing
   * hand, back 0..1 sweeps the whole span towards the tail. */
  public pose(open:number,lift:number,tip=lift,back=0):void{
    Object.assign(this.now,{open,lift,tip,back});
    const position=this.vanes.geometry.getAttribute('position') as THREE.BufferAttribute,normal=this.vanes.geometry.getAttribute('normal') as THREE.BufferAttribute;
    if(open<=.0005){
      if(this.folded)return;
      this.folded=true;
      (position.array as Float32Array).set(this.restPosition);(normal.array as Float32Array).set(this.restNormal);
      position.needsUpdate=normal.needsUpdate=true;
      this.arm.position.set(0,0,0);this.arm.quaternion.identity();this.arm.scale.copy(ONE);
      return;
    }
    this.folded=false;
    const side=this.side,angle=(k:number)=>side*(-.30+1.28*k);
    // The span is posed in the body's frame, whatever the folded wing does.
    const toGroup=this.group.quaternion.clone().invert();
    const shoulder=new THREE.Vector3(side*SHOULDER.x,SHOULDER.y,SHOULDER.z).sub(this.group.position).applyQuaternion(toGroup);
    const span=toGroup.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.30*(1-back),side*.85*back,angle(lift),'ZYX')));
    const bend=THREE.MathUtils.clamp(angle(tip)-angle(lift),-.42,.42);
    const wrist=new THREE.Quaternion(),turn=new THREE.Quaternion(),target=new THREE.Quaternion();
    const at=new THREE.Vector3(),root=new THREE.Vector3(),p=new THREE.Vector3(),n=new THREE.Vector3();
    const out=position.array as Float32Array,outN=normal.array as Float32Array;
    for(const bone of this.bones){
      const {quill}=bone,o=quill.open;
      // The arm leaves the flank first, the hand fans out last.
      const k=ease(open*1.25-.25*quill.hand);
      at.copy(bone.at);
      // Everything lying over the hand bends with it, coverts included.
      wrist.setFromAxisAngle(FORWARD,bend*ease((o.x-.044)/.016));
      at.x-=side*WRIST;at.applyQuaternion(wrist);at.x+=side*WRIST;
      at.applyQuaternion(span).add(shoulder);
      root.copy(quill.root).lerp(at,k);
      target.copy(span).multiply(wrist).multiply(bone.spread);
      turn.copy(bone.folded).slerp(target,k);
      const long=1+(o.length-1)*k,wide=1+(o.width-1)*k,flat=1-.86*k;
      for(let i=quill.first;i<quill.first+quill.count;i++){
        const j=i*6,m=i*3;
        p.set(this.local[j]!*long,this.local[j+1]!*flat,this.local[j+2]!*wide).applyQuaternion(turn).add(root);
        // A flattened vane faces up all over: normals scale the other way round.
        n.set(this.local[j+3]!/long,this.local[j+4]!/flat,this.local[j+5]!/wide).normalize().applyQuaternion(turn);
        out[m]=p.x;out[m+1]=p.y;out[m+2]=p.z;outN[m]=n.x;outN[m+1]=n.y;outN[m+2]=n.z;
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
    // It slims under its feathers before it turns, so that it never shows bare.
    const k=ease(open*1.35-.18),slim=ease(open*2.6);
    this.arm.quaternion.identity().slerp(target.copy(span).multiply(this.armSpread),k);
    this.arm.scale.set(1-.72*slim,1-.60*slim,1-.46*slim);
    const centre=new THREE.Vector3(0,-.008,-.026);
    at.set(side*.034,.0005,.006).applyQuaternion(span).add(shoulder);
    root.copy(centre).lerp(at,k);
    this.arm.position.copy(root).sub(p.copy(centre).multiply(this.arm.scale).applyQuaternion(this.arm.quaternion));
  }
}
