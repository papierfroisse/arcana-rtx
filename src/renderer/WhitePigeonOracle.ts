/**
 * Squiky — a procedural white domestic pigeon, based on the owner's photos.
 * Anatomy and materials are local, with planted feet and a neck-led performance
 * driven by SquikyMotion. No external model or animation downloads.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SquikyMotion, SQUIKY_PERCH, type GazeMode } from './SquikyMotion.ts';
import type { DealPose } from './SquikyDeal.ts';
import {localRestFoot,type FootIndex,type FootContact} from './SquikyGait.ts';
import {buildVaneMaps} from './FeatherSurface.ts';
import {buildBodyPlumageMaps} from './PlumageSurface.ts';
import {PlumageCoat,PlumageMaterial,buildFeatherMesh,type Feather} from './PlumageCoat.ts';
import {WingRig,type Quill} from './WingRig.ts';
import {PigeonContactRig,PIGEON_DIGITS} from './TableContact.ts';

/**
 * A single watertight loft from breast through crown, including the neck.
 * The upper rings are deformed with the head joint, so the neck cannot
 * separate from a rigid ball-shaped skull. CPU deformation touches only
 * those rings, keeps the same material and avoids extra shader variants.
 */
const NECK_JOINT=new THREE.Vector3(0,.132,.029);
const HEAD_SIZE=.88,BILL_DROOP=.40;
/** Bill, cere and eyes stay bare; everything else is feathered. */
function isBareFace(p:THREE.Vector3):boolean{
  return Math.hypot(Math.abs(p.x)-.01866,p.y-.1438,p.z-.0434)<.0060||Math.hypot(p.x,p.y-.1372,p.z-.0560)<.0080;
}
/** Ambient light missing under the wings, the belly and the chin. */
function plumageOcclusion(p:THREE.Vector3):number{
  const s=THREE.MathUtils.smoothstep;
  const belly=.20*(1-s(p.y,.004,.052));
  const wing=.20*s(Math.abs(p.x),.034,.050)*s(p.y,.030,.046)*(1-s(p.y,.088,.102))*(1-s(p.z,.030,.058));
  const chin=.08*Math.exp(-(((p.y-.124)/.010)**2))*s(p.z,.040,.056);
  return 1-belly-wing-chin;
}
class PigeonSkin {
  readonly mesh:THREE.Mesh;
  private readonly layers:{mesh:THREE.Mesh;base:Float32Array;normals:Float32Array;weights:Float32Array;centers:Float32Array;slopes:Float32Array;breath:Float32Array;ruffle:Float32Array}[]=[];
  private readonly v=new THREE.Vector3();
  private readonly n=new THREE.Vector3();
  private readonly transformed=new THREE.Vector3();
  private readonly center=new THREE.Vector3();
  private readonly ringRotation=new THREE.Quaternion();
  private readonly tangentRotation=new THREE.Quaternion();
  private readonly neckEndShift=new THREE.Vector3();
  private readonly tangentDelta=new THREE.Vector3();
  private readonly restTangent=new THREE.Vector3();
  private readonly deformedTangent=new THREE.Vector3();
  private centerZ:(y:number)=>number=()=>0;
  private readonly coat:PlumageCoat;

  constructor(material:THREE.Material,coarse=1){
    // Dimensions are in metres after conversion from mm. The uppermost
    // rings describe the forehead, cheeks and round crown of Squiky.
    const profile=[
      [0,0,0,-8],[6,22,33,-10],[17,40,58,-12],[35,54,81,-16],
      [54,59,91,-20],[68,59,86,-14],[84,54,72,0],[96,46,54,14],
      [108,33.5,39,23],[119,27,28.5,28],[128.6,22.6,24.8,30],
      [136.5,22,27.3,30.9],[143.5,21.6,26.6,30.7],[150.6,18.9,22.6,29.7],
      [156.7,14.2,17,28.7],[161.1,8.2,10.8,28],[162.9,0,0,28],
    ];
    const curve=new THREE.CatmullRomCurve3(profile.map(([y,x,z])=>new THREE.Vector3(x,y,z)));
    const shift=new THREE.CatmullRomCurve3(profile.map(([y,,,d])=>new THREE.Vector3(d,y,0)));
    // Lookup the original centreline before deforming any ring.
    const centerSamples=Array.from({length:513},(_,i)=>shift.getPoint(i/512));
    this.centerZ=(y:number)=>{
      let lo=0,hi=centerSamples.length-1;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(centerSamples[mid]!.y*.001<y)lo=mid;else hi=mid;}
      const a=centerSamples[lo]!,b=centerSamples[hi]!;
      const t=THREE.MathUtils.clamp((y*1000-a.y)/Math.max(.00001,b.y-a.y),0,1);
      return THREE.MathUtils.lerp(a.x,b.x,t)*.001;
    };
    const radial=48,vertical=52;
    const geo=new THREE.SphereGeometry(1,radial,vertical);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=1-Math.floor(i/(radial+1))/vertical;
      const theta=(i%(radial+1))*Math.PI*2/radial;
      const r=curve.getPoint(u);
      pos.setXYZ(i,-Math.max(0,r.x)*Math.cos(theta)*.001,r.y*.001,(Math.max(0,r.z)*Math.sin(theta)+shift.getPoint(u).x)*.001);
    }
    const plumageColors=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),z=pos.getZ(i);
      // A soft ivory undertone beneath the large overlapping feathers. The
      // chest, brow and crown keep the bird's characteristic clean white.
      const underside=1-THREE.MathUtils.smoothstep(y,.018,.076);
      const rump=THREE.MathUtils.smoothstep(-z,.035,.115);
      // Match the soft coat at the wing seam, especially in the CPU view
      // where the continuous skin is visible without instanced feathers.
      const cavity=1-plumageOcclusion(this.v.fromBufferAttribute(pos,i));
      const tint=1-.065*underside-.035*rump-.65*cavity;
      plumageColors.set([tint,tint*.996,tint*.988],i*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(plumageColors,3));
    geo.computeVertexNormals();
    // The calling factory supplies a vertex-coloured material with all its
    // maps; NodeMaterial.clone() does not copy standard map/roughness inputs.
    this.mesh=new THREE.Mesh(geo,material);
    this.mesh.name='Squiky.continuousPlumage';
    this.mesh.castShadow=true;
    this.addLayer(this.mesh);
    // The visible feathers are hinged on this skin and follow its pose.
    this.coat=new PlumageCoat(geo,radial,vertical,isBareFace,plumageOcclusion,coarse);
    this.mesh.add(this.coat.mesh);
  }
  private addLayer(mesh:THREE.Mesh):void {
    const geo=mesh.geometry,pos=geo.attributes.position;
    const weights=new Float32Array(pos.count),centers=new Float32Array(pos.count),slopes=new Float32Array(pos.count);
    const breath=new Float32Array(pos.count),ruffle=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),w=THREE.MathUtils.clamp((y-.085)/.047,0,1);
      weights[i]=w*w*(3-2*w);centers[i]=this.centerZ(y);
      slopes[i]=w>0&&w<1?(this.centerZ(y+.0006)-this.centerZ(y-.0006))/.0012:0;
      // Preserve legs, hips, back and skull while the breast expands.
      const forward=pos.getZ(i)-centers[i]!;
      breath[i]=THREE.MathUtils.smoothstep(y,.018,.041)*(1-THREE.MathUtils.smoothstep(y,.061,.085))
        *THREE.MathUtils.smoothstep(forward,-.025,.055);
      // Mantle feathers lift less than a millimetre in a settling shake.
      ruffle[i]=mesh===this.mesh?0:THREE.MathUtils.smoothstep(y,.039,.065)
        *(1-THREE.MathUtils.smoothstep(y,.084,.103))*(1-.66*THREE.MathUtils.smoothstep(forward,-.018,.04));
    }
    (pos as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    (geo.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    geo.computeBoundingSphere();geo.boundingSphere!.radius+=.06;
    this.layers.push({mesh,base:new Float32Array(pos.array),normals:new Float32Array(geo.attributes.normal.array),weights,centers,slopes,breath,ruffle});
  }
  // The inside of a tight bend is shorter than the radius of the breast.
  // Bridge the compressed rows from chin to bib before computing normals.
  // Use the two adjacent rows for tangent directions. Both anchors are fixed.
  private easeThroat(p:THREE.BufferAttribute|THREE.InterleavedBufferAttribute,base:Float32Array,bow:number):void{
    if(bow<=0)return;
    const stride=49,chin=16,bib=33,handle=.004;
    const a=this.center,b=this.transformed,c=this.restTangent,d=this.deformedTangent;
    for(let col=0;col<stride;col++){
      a.fromBufferAttribute(p,chin*stride+col);
      // Anchor to the rest profile so breathing never pulls on the skull.
      d.fromArray(base,3*(bib*stride+col));
      b.fromBufferAttribute(p,(chin-1)*stride+col).sub(a).setLength(-handle).add(a);
      c.fromArray(base,3*((bib+1)*stride+col)).sub(d).setLength(-handle).add(d);
      for(let row=chin+1;row<bib;row++){
        const i=row*stride+col,t=(row-chin)/(bib-chin),u=1-t;
        this.v.copy(a).multiplyScalar(u*u*u).addScaledVector(b,3*u*u*t)
          .addScaledVector(c,3*u*t*t).addScaledVector(d,t*t*t);
        this.n.fromBufferAttribute(p,i).lerp(this.v,bow);
        p.setXYZ(i,this.n.x,this.n.y,this.n.z);
      }
    }
  }
  pose(joint:THREE.Group,breath=0,ruffle=0,bellyRuffle=ruffle):void{
    // Hermite displacement pins the chest and exactly matches the rigid skull
    // at its upper join. Its derivative guides neck cross-sections around a
    // deep bow rather than making horizontal rings cross through each other.
    const bottom=.085,top=NECK_JOINT.y,span=top-bottom;
    this.center.set(0,top,this.centerZ(top));
    this.neckEndShift.copy(this.center).sub(NECK_JOINT).applyQuaternion(joint.quaternion).add(joint.position).sub(this.center);
    const topSlope=(this.centerZ(top+.0006)-this.centerZ(top-.0006))/.0012;
    this.restTangent.set(0,span,topSlope*span);
    this.tangentDelta.copy(this.restTangent).applyQuaternion(joint.quaternion).sub(this.restTangent);
    const bow=THREE.MathUtils.smoothstep(top-joint.position.y,.008,.034);
    // A folded neck compresses in its sagittal plane, not like an inflated
    // rubber hose. The skull retains its dimensions and the breast is fixed.
    const tuck=THREE.MathUtils.smoothstep(top-joint.position.y,.021,.070);
    for(const layer of this.layers){
      const p=layer.mesh.geometry.attributes.position,n=layer.mesh.geometry.attributes.normal;
      for(let i=0;i<layer.weights.length;i++){
        const w=layer.weights[i]!,b=layer.breath[i]!,r=layer.ruffle[i]!;
        if(w===0&&b===0&&r===0)continue;
        this.v.fromArray(layer.base,i*3);
        const y=this.v.y;
        this.v.x*=1+.55*breath*b;
        this.v.z+=.078*breath*b;
        if(r!==0){
          this.n.fromArray(layer.normals,i*3);
          this.v.addScaledVector(this.n,.00065*ruffle*r);
        }
        if(w===0){
          p.setXYZ(i,this.v.x,this.v.y,this.v.z);
          continue;
        }
        this.center.set(0,y,layer.centers[i]!);
        this.ringRotation.identity().slerp(joint.quaternion,w);
        this.transformed.copy(this.center).sub(NECK_JOINT).applyQuaternion(joint.quaternion).add(joint.position);
        this.transformed.lerp(this.center,1-w);
        if(w<.999999&&bow>0){
          const u=THREE.MathUtils.clamp((y-bottom)/span,0,1);
          const u2=u*u;
          // Only a deep bow needs the tangent-guided warp. Normal motions
          // and carrying retain the smooth loft to avoid a kink at the throat.
          this.deformedTangent.copy(this.center).addScaledVector(this.neckEndShift,3*u2-2*u2*u)
            .addScaledVector(this.tangentDelta,u2*u-u2);
          this.transformed.lerp(this.deformedTangent,bow);
          const slope=layer.slopes[i]!;
          this.restTangent.set(0,span,slope*span);
          this.deformedTangent.copy(this.restTangent).addScaledVector(this.neckEndShift,6*u-6*u2)
            .addScaledVector(this.tangentDelta,3*u2-2*u);
          if(this.deformedTangent.lengthSq()>1e-8){
            this.tangentRotation.setFromUnitVectors(this.restTangent.normalize(),this.deformedTangent.normalize());
            // Rings stay square to the neck: it arches over the breast instead
            // of sinking into the body like the inside of a bowl.
            this.ringRotation.slerp(this.tangentRotation,(1-(2*u-1)**6)*bow);
          }
        }
        const u=THREE.MathUtils.clamp((y-bottom)/span,0,1);
        const fold=Math.sin(Math.PI*u)**2*tuck;
        this.v.sub(this.center);
        this.v.x*=1-.15*fold;
        this.v.z*=1-.16*fold;
        this.v.applyQuaternion(this.ringRotation).add(this.transformed);
        p.setXYZ(i,this.v.x,this.v.y,this.v.z);
        if(layer.mesh!==this.mesh){
          this.n.fromArray(layer.normals,i*3);
          this.n.x/=1-.15*fold;this.n.z/=1-.16*fold;
          this.n.applyQuaternion(this.ringRotation).normalize();
          n.setXYZ(i,this.n.x,this.n.y,this.n.z);
        }
      }
      // Use actual deformed surface normals rather than rotating the rest
      // normals through a non-rigid fold. Weld the duplicate UV seam normals.
      if(layer.mesh===this.mesh){
        this.easeThroat(p,layer.base,THREE.MathUtils.smoothstep(top-joint.position.y,.008,.018));
        layer.mesh.geometry.computeVertexNormals();
        const radial=49,vertical=52;
        // The UV poles are duplicated as well; average all incident faces.
        for(const row of [0,vertical]){
          this.n.set(0,0,0);
          for(let col=0;col<radial;col++)this.n.add(this.v.fromBufferAttribute(n,row*radial+col));
          this.n.normalize();
          for(let col=0;col<radial;col++)n.setXYZ(row*radial+col,this.n.x,this.n.y,this.n.z);
        }
        for(let row=1;row<vertical;row++){
          const a=row*radial,b=a+radial-1;
          this.n.fromBufferAttribute(n,a).add(this.v.fromBufferAttribute(n,b)).normalize();
          n.setXYZ(a,this.n.x,this.n.y,this.n.z);n.setXYZ(b,this.n.x,this.n.y,this.n.z);
        }
      }
      p.needsUpdate=n.needsUpdate=true;
    }
    this.coat.follow(ruffle,bellyRuffle);
  }
}

/**
 * A single vane map used by all flight feathers. Coordinates run from
 * root (v=0) to tip (v=1), with a subtle rachis and slanted fine barbs.
 * No baked direct light or external asset is needed.
 */
function buildFlightFeatherMaterial(lite=false): THREE.MeshPhysicalNodeMaterial {
  const maps=buildVaneMaps();
  return new PlumageMaterial({
    map:maps.albedo,normalMap:maps.normal,normalScale:new THREE.Vector2(.63,.63),
    roughnessMap:maps.roughness,color:0xffffff,roughness:.89,metalness:0,sheen:lite?0:.32,sheenRoughness:.72,
    sheenColor:new THREE.Color('#faf3e6'),side:THREE.DoubleSide,vertexColors:true,
  });
}

/**
 * Thin sculpted feather, not an ellipsoid. A vane has a flattened convex
 * cross section, narrow root, broad middle, rounded tapered tip and a
 * tiny rachis ridge. The position callback wraps it around the wing.
 */
function buildVane(
  length: number,width: number, surface:(u:number,v:number,w:number)=>THREE.Vector3,
  seed: number,
): THREE.BufferGeometry {
  const along=length>.060?16:length>.032?12:9,across=length>.045?8:6;
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let i=0;i<=along;i++){
    const t=i/along;
    // Rapid broadening at the buried quill, then narrowing toward the tip.
    const rootEase=Math.min(1,t/.20),tipEase=Math.min(1,(1-t)/.17);
    const taper=Math.max(.09,Math.sin(rootEase*Math.PI*.5)*Math.pow(Math.max(0,tipEase),.42)*(.82+.18*t));
    const asymmetric=.09*Math.sin(seed*2.3)*t;
    for(let j=0;j<=across;j++){
      const acrossU=j/across, v=acrossU*2-1;
      const p=surface(t*length,(v+asymmetric)*width*.5*taper,t);
      positions.push(p.x,p.y,p.z);uv.push(acrossU,t);
      // Soft occlusion at overlapping vane margins, with a warmer shaft.
      const edge=1-.15*Math.pow(Math.abs(v),4);
      const root=.74+.26*THREE.MathUtils.smoothstep(t,0,.56);
      const shade=edge*root*(.94+.06*Math.sin(seed*3.7));
      const quill=.03*Math.exp(-v*v*45)*Math.sin(Math.PI*t);
      colors.push(shade+quill,shade+.5*quill,shade*(1-.025*(1-t)));
      if(i<along&&j<across){
        const k=i*(across+1)+j;
        indices.push(k,k+1,k+across+1,k+1,k+across+2,k+across+1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function buildSculptedWing(side:-1|1,bodyMat:THREE.Material,vaneMat:THREE.Material):{group:THREE.Group;rig:WingRig} {
  const wing=new THREE.Group(),arm=new THREE.Group();
  arm.name='Squiky.wingArm';wing.add(arm);
  wing.name=side<0?'Squiky.leftWing':'Squiky.rightWing';
  // The scapular mass is a tapered, buried support, not a fully exposed
  // oval plate. The folded primaries angle along the rump.
  const shell=new THREE.SphereGeometry(1,28,20);
  const a=shell.attributes.position;
  // Tuck the leading edge into the breast. The support and every covert
  // share this profile so the feather roots stay embedded.
  const midX=(z:number)=>.003+.0015*z-.004*THREE.MathUtils.smoothstep(z,.08,.92);
  const halfX=(z:number)=>.017*(.88+.12*z);
  const centerY=(z:number)=>-.008+z*.016;
  for(let n=0;n<a.count;n++){
    const x=a.getX(n),y=a.getY(n),z=a.getZ(n);
    a.setXYZ(n,side*(midX(z)+x*halfX(z)),y*.031+centerY(z),z*.083-.026);
  }
  if(side===-1){
    const idx=shell.index!;
    for(let n=0;n<idx.count;n+=3){
      const t=idx.getX(n+1);idx.setX(n+1,idx.getX(n+2));idx.setX(n+2,t);
    }
  }
  shell.computeVertexNormals();
  const shoulder=new THREE.Mesh(shell,bodyMat);
  shoulder.name='Squiky.wingSupport';shoulder.castShadow=true;arm.add(shoulder);
  const plumes:THREE.BufferGeometry[]=[],quills:Quill[]=[];
  let vertices=0;
  const surfaceX=(y:number,z:number)=>{
    const u=(z+.026)/.083;
    const v=(y-centerY(u))/.031;
    return midX(u)+halfX(u)*Math.sqrt(Math.max(0,1-u*u-v*v));
  };
  const plume=(y0:number,z0:number,y1:number,z1:number,width:number,level:number,seed:number,
    hand:number,x:number,z:number,angle:number,length:number,breadth:number,y=0)=>{
    const dy=y1-y0,dz=z1-z0,L=Math.hypot(dy,dz);
    const ny=-dz/L,nz=dy/L;
    plumes.push(buildVane(L,width,(_u,v,t)=>{
      let y=y0+dy*t+ny*v, z=z0+dz*t+nz*v;
      // The short coverts wrap the shoulder rather than forming pointed
      // cards outside its elliptical support. The long primaries remain free.
      if(L<.052){
        let su=(z+.026)/.083,sv=(y-centerY(su))/.031;
        const radius=Math.hypot(su,sv);
        if(radius>1.012){su*=1.012/radius;sv*=1.012/radius;z=su*.083-.026;y=centerY(su)+sv*.031;}
      }
      const root=-(level+.0007)*(1-THREE.MathUtils.smoothstep(t,0,.32));
      const camber=(.00068+.00045*(1-t))*Math.sin(Math.PI*t)*(1-Math.pow(Math.abs(v)/(width*.5),2));
      // Small raised rachis and slightly separating tips reveal shingling.
      const rachis=.00022*Math.exp(-Math.pow(v/(width*.065),2))*Math.sin(Math.PI*t);
      const lift=.00053*t*t+level+root+camber+rachis;
      return new THREE.Vector3(side*(surfaceX(y,z)+lift),y,z);
    },seed));
    const count=plumes.at(-1)!.attributes.position!.count;
    const root=new THREE.Vector3(side*surfaceX(y0,z0),y0,z0),tip=new THREE.Vector3(side*surfaceX(y1,z1),y1,z1);
    quills.push({first:vertices,count,root,axis:tip.sub(root).normalize(),face:new THREE.Vector3(side,0,0),
      open:{x,y,z,angle,length:length/L,width:breadth/width},hand});
    vertices+=count;
  };
  // The last numbers of each plume are its place on the open wing.
  // Ten long primaries, arranged in a real folded stack towards the tail.
  for(let f=0;f<10;f++){
    const t=f/9;
    plume(-.025+.034*t,.031-.021*t,-.036+.020*t,-.077-.044*t,.0155,.0011,f,
      1,.066+.016*(1-t),.016-.010*t,-.02+1.30*t,.118-.030*t+.010*Math.sin(Math.PI*t),.0205,-.0004*f);
  }
  // Secondaries: the broad overlapping bar across the lower folded wing.
  for(let f=0;f<9;f++){
    const t=f/8;
    plume(.018+.005*Math.sin(t*Math.PI),.044-.081*t,-.019+.005*t,-.017-.073*t,.0185,.0018,12+f,
      .25*t,.002+.066*t,.006,1.60-.24*t,.080+.006*t,.0225,-.0076+.0004*f);
  }
  // Three staggered rows of coverts with rounded, slightly irregular tips.
  // Feathers get smaller closer to the shoulder. Roots remain buried.
  // Open, they tile the arm in rows and hide every quill.
  const covert=(t:number,row:number):[number,number,number,number,number,number,number]=>{
    const hand=Math.max(0,1-t*2.4);
    return [hand,.084-.080*t+.012*hand,.013-.003*row+.006*Math.sin(Math.PI*t)+row*.004,.55+.92*Math.min(1,t*2.2),.048-.010*row,.0215-.0015*row,.0042+.0014*row];
  };
  for(let row=0;row<3;row++){
    const count=9-row;
    for(let f=0;f<count;f++){
      const t=(f+.35*(row%2))/(count-1+.35*(row%2));
      const random=Math.sin((row*19+f)*31.79);
      const y0=.014+row*.006+.006*Math.sin(Math.PI*t);
      const z0=.046-.078*t;
      plume(y0,z0,y0-(.022-row*.004)+random*.0012,z0-(.028-row*.005),
        .014-row*.001,.0003+.0002*row,30+row*11+f,
        ...covert(1-t,row));
    }
  }
  // Small anterior coverts soften the transition from the exposed shoulder
  // into the folded vane stack, especially from the player's front view.
  for(let f=0;f<7;f++){
    const t=f/6,z0=.041-.006*t,y0=-.007+.025*t;
    plume(y0,z0,y0-.011-(f%2)*.001,z0-.015,.0088,.0003,115+f,...covert((f+.5)/7,3));
  }
  // Shoulder mantle: short feathers bridge wing and breast along its edge.
  for(let f=0;f<6;f++){
    const t=f/5;
    plume(.029-.006*t,.042-.067*t,.014-.005*t,.023-.066*t,.014,.0006,68+f,...covert((f+.5)/6,1.5));
  }
  const combined=mergeGeometries(plumes)!;
  for(const geo of plumes)geo.dispose();
  let mesh:THREE.Mesh;
  {
    // The vane frame (width x length) points towards -X. Mirroring
    // positions across the sagittal plane must also reverse the winding.
    if(side===1){
      const triangles=combined.index!;
      for(let i=0;i<triangles.count;i+=3){
        const b=triangles.getX(i+1);
        triangles.setX(i+1,triangles.getX(i+2));
        triangles.setX(i+2,b);
      }
      combined.computeVertexNormals();
    }
    mesh=new THREE.Mesh(combined,vaneMat);
    mesh.name='Squiky.foldedWingFeathers';
    mesh.castShadow=true;wing.add(mesh);
  }
  // Lesser and median coverts: soft tiles over the whole shoulder, smaller
  // towards the leading edge, so no patch of the support remains visible.
  const coverts:Feather[]=[];
  const rnd=(a:number,b:number)=>{const f=Math.sin(a*57.31+b*13.17)*43758.5453;return f-Math.floor(f);};
  // Angle 0 faces outwards; beyond a quarter turn it is the inner, body side.
  const spot=(u:number,angle:number)=>{
    const r=Math.sqrt(Math.max(0,1-u*u));
    return new THREE.Vector3(side*(midX(u)+halfX(u)*r*Math.cos(angle)+.0026*Math.max(0,Math.cos(angle))),centerY(u)+.031*r*Math.sin(angle),u*.083-.026);
  };
  for(let row=0;row<17;row++){
    const u=.975-.020*row-.0030*row*row,size=THREE.MathUtils.lerp(.0085,.0185,Math.min(1,row/13));
    const reach=u>.30?Math.PI:THREE.MathUtils.lerp(1.62,Math.PI,THREE.MathUtils.smoothstep(u,.05,.30));
    const ring=.052*Math.sqrt(1-u*u)*reach,count=Math.max(6,Math.round(ring/(size*.40)));
    for(let k=0;k<count;k++){
      const a=rnd(row,k),b=rnd(k,row+5),angle=((k+.5*(row%2)+(a-.5)*.4)/count*2-1)*reach;
      // The long secondaries and primaries stay visible at the lower back.
      if(row>9&&Math.sin(angle)<-.50+.16*(row-10))continue;
      const root=spot(u,angle),n=spot(u,angle+.05).sub(spot(u,angle-.05)).cross(spot(u-.02,angle).sub(spot(u+.004,angle))).normalize();
      const out=new THREE.Vector3(side*Math.cos(angle),Math.sin(angle),1.6*u);
      if(n.dot(out)<0)n.negate();
      // At the leading edge the tiles run back over the rounded front.
      const down=spot(u-.03,angle).sub(spot(u+.004,angle)).normalize().lerp(new THREE.Vector3(0,-.26,-1).normalize(),1-THREE.MathUtils.smoothstep(u,.45,.80));down.addScaledVector(n,-down.dot(n)).normalize().addScaledVector(n,-3.6*size).normalize();
      const under=THREE.MathUtils.smoothstep(-Math.sin(angle),.35,1),inner=THREE.MathUtils.smoothstep(-Math.cos(angle),-.25,.45);
      coverts.push({root,normal:n,down,length:size*(.95+.3*a),width:size*(.74+.18*b),lift:u>.6?.0002:.0004+.0007*a*a,
        bendAlong:9,bendAcross:28,tone:(.96+.04*b)*(1-.13*under)*(1-.14*inner)});
    }
  }
  const soft=buildFeatherMesh(coverts,false).mesh;soft.name='Squiky.softCoverts';arm.add(soft);
  return {group:wing,rig:new WingRig(side,wing,mesh,arm,quills)};
}

/** Folded tail rectrices taper behind the rounded rump, sitting above the tabletop. */
function buildTail(vaneMat:THREE.Material) {
  const feathers:THREE.BufferGeometry[]=[];
  const hinges:{start:number;end:number;x:number;angle:number}[]=[];
  let start=0;
  for(let i=0;i<12;i++){
    const f=i-5.5;
    const L=.088-Math.abs(f)*.0017+.0011*Math.sin(i*2.7);
    feathers.push(buildVane(L,.019,(u,v,t)=>new THREE.Vector3(
      f*.0028+f*.0027*t+v,
      -.013*t+.0024*Math.sin(t*Math.PI)*(1-Math.abs(v)/.010)+.004*(5.5-Math.abs(f))/5.5-.0018*(f/5.5)**2*t,
      -u,
    ),80+i));
    const end=start+feathers[i]!.attributes.position.count;
    hinges.push({start,end,x:f*.0028,angle:f*.032});
    start=end;
  }
  // Upper tail coverts blend the base into the rump.
  for(let i=0;i<7;i++){
    const f=i-3;
    feathers.push(buildVane(.038-Math.abs(f)*.001,.016,(u,v,t)=>new THREE.Vector3(
      f*.006+v,.006-.004*t+.0014*Math.sin(t*Math.PI),-u,
    ),100+i));
  }
  const geo=mergeGeometries(feathers)!;
  for(const g of feathers)g.dispose();
  const {position,color}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const ink=THREE.MathUtils.smoothstep(-position.getZ(i),.074,.085)
      *(1-THREE.MathUtils.smoothstep(Math.abs(position.getX(i)),.008,.023));
    color.setXYZ(i,color.getX(i)*(1-.91*ink),color.getY(i)*(1-.9*ink),color.getZ(i)*(1-.87*ink));
  }
  const tail=new THREE.Mesh(geo,vaneMat);
  tail.name='Squiky.tailFeathers';tail.castShadow=true;
  // Rotate each rectrix about its quill, keeping a single draw call and
  // identical geometry in the software renderer. Coverts stay on the rump.
  const normal=geo.attributes.normal;
  const rest=position.array.slice(),restN=normal.array.slice();
  (position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  (normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius+=.018;
  let amount=0;
  function spread(value:number){
    const next=value<.001?0:Math.min(1,value);
    if(next===amount)return;
    amount=next;
    if(!amount){
      position.array.set(rest);normal.array.set(restN);
      position.needsUpdate=normal.needsUpdate=true;
      geo.boundingBox=null;
      return;
    }
    for(const h of hinges){
      const angle=amount*h.angle,c=Math.cos(angle),s=Math.sin(angle);
      for(let i=h.start;i<h.end;i++){
        const j=i*3,x=rest[j]!-h.x,z=rest[j+2]!;
        position.setXYZ(i,h.x+c*x-s*z,rest[j+1]!,s*x+c*z);
        const nx=restN[j]!,nz=restN[j+2]!;
        normal.setXYZ(i,c*nx-s*nz,restN[j+1]!,s*nx+c*nz);
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
    geo.boundingBox=null;
  }
  return {mesh:tail,spread,get amount(){return amount}};
}

/** Curved profile of the pointed pale pink bill, with a round base and gently hooked tip. */
function buildBeak(upper:boolean):THREE.BufferGeometry {
  const shape=new THREE.SphereGeometry(1,28,16);
  const p=shape.attributes.position;
  const colors=new Float32Array(p.count*3);
  const root=new THREE.Color(upper?'#cf6b69':'#c05f62');
  const middle=new THREE.Color(upper?'#dd8580':'#d27a78');
  const tip=new THREE.Color(upper?'#e3aaa2':'#dfa39d');
  for(let n=0;n<p.count;n++){
    const z=p.getZ(n),t=(z+1)*.5;
    const width=(upper?.0062:.0050)*(1-.66*t);
    const localY=p.getY(n);
    // Shared curved cutting edge in face space. Flatten the two opposing
    // surfaces so the relaxed bill closes all the way back to the cere.
    const along=t-(upper?0:.0006/.0176);
    const seam=-.00245-.0062*along*along;
    const inner=upper?localY<0:localY>0;
    const depth=inner?.00017:upper?.0062:.0027;
    const center=seam+(upper?.00014:-.00014);
    // The upper tip hooks over the lower one.
    const hook=upper?.0008*THREE.MathUtils.smoothstep(t,.78,1):0;
    const y=center+localY*depth*(1-.28*t)-hook;
    p.setXYZ(n,p.getX(n)*width,y+(upper?.0005:.0055),z*.0088);
    const tone=root.clone().lerp(middle,THREE.MathUtils.smoothstep(t,.12,.58))
      .lerp(tip,THREE.MathUtils.smoothstep(t,.65,1));
    tone.multiplyScalar(.92+.08*THREE.MathUtils.smoothstep(localY,-.8,.4));
    colors.set([tone.r,tone.g,tone.b],n*3);
  }
  shape.setAttribute('color',new THREE.BufferAttribute(colors,3));
  shape.computeVertexNormals();
  return shape;
}

/** One continuous powdery cere, with a shallow medial notch, rather than
 * two protruding balls above the bill. Fine vertex variations are local. */
function buildCere():THREE.BufferGeometry{
  const geo=new THREE.SphereGeometry(1,24,16),pos=geo.attributes.position;
  const colors=new Float32Array(pos.count*3),pale=new THREE.Color('#e6b3ab'),rose=new THREE.Color('#cb7d79');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const notch=y>0?.00075*Math.exp(-((x/.26)**2))*y:0;
    const grain=.00009*Math.sin(x*31+z*13)*Math.sin(y*17+z*27);
    pos.setXYZ(i,x*.0063,y*.0030-notch+grain,z*.0046-.0018*x*x);
    const c=pale.clone().lerp(rose,.16+.28*(1-y)*.5+.09*Math.sin(x*19+z*13)*Math.sin(y*11));
    colors.set([c.r,c.g,c.b],i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();return geo;
}

/** Dark central pupil, narrow dark-brown iris and limbal ring; the physical
 * cornea reflects scene illumination instead of a painted white sphere. */
function buildEyeDome():THREE.BufferGeometry{
  const radius=.00445,geo=new THREE.SphereGeometry(radius,32,24),pos=geo.attributes.position;
  const colors=new Float32Array(pos.count*3);
  const pupil=new THREE.Color('#100908'),iris=new THREE.Color('#371c17'),limbus=new THREE.Color('#1c1310');
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)/radius,y=pos.getY(i)/radius,z=pos.getZ(i)/radius;
    const r=Math.hypot(x,y),theta=Math.atan2(y,x);
    const irisWeight=THREE.MathUtils.smoothstep(r,.66,.88)*(1-THREE.MathUtils.smoothstep(r,.94,1));
    const streak=.82+.18*Math.sin(theta*23+.5*Math.sin(theta*7));
    const c=pupil.clone().lerp(iris,irisWeight*streak).lerp(limbus,THREE.MathUtils.smoothstep(r,.95,1));
    if(z<0)c.copy(limbus);
    colors.set([c.r,c.g,c.b],i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));return geo;
}

/** Curved, tapered toe or nail with subtle transverse skin scales. */
function taperedDigit(points: THREE.Vector3[], radius: number, tip: number, scales: boolean): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segments=20, sides=8;
  const geometry=new THREE.TubeGeometry(curve,segments,1,sides,false);
  const pos=geometry.attributes.position;
  const colors:number[]=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments, center=curve.getPointAt(t);
    const scaleBand=scales ? 1-.105*Math.pow(Math.max(0,Math.cos(t*Math.PI*22)),8) : 1;
    const r=(radius+(tip-radius)*t)*scaleBand;
    for(let j=0;j<=sides;j++){
      const n=i*(sides+1)+j;
      pos.setXYZ(n,center.x+(pos.getX(n)-center.x)*r,center.y+(pos.getY(n)-center.y)*r,center.z+(pos.getZ(n)-center.z)*r);
      const tint=scales?.86+.14*scaleBand:1;
      colors.push(tint,tint,tint);
    }
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The toe group follows a contact anchor; the upper shank bends back
 * toward the neutral hip, instead of moving a stiff leg out of the belly. */
class PigeonFootRig {
  private base:Float32Array;
  private weights:Float32Array;
  private lastOffset=new THREE.Vector3();
  private thighRest:THREE.Vector3;
  readonly group:THREE.Group;
  private thigh:THREE.Mesh;
  private geometry:THREE.BufferGeometry;
  constructor(group:THREE.Group,thigh:THREE.Mesh,geometry:THREE.BufferGeometry){
    this.group=group;this.thigh=thigh;this.geometry=geometry;
    const p=geometry.attributes.position;
    this.base=new Float32Array(p.array);this.weights=new Float32Array(p.count);
    this.thighRest=thigh.position.clone();
    for(let i=0;i<p.count;i++){
      const u=THREE.MathUtils.clamp((p.getY(i)+.048)/.036,0,1);
      this.weights[i]=u*u*(3-2*u);
    }
    (p as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    geometry.computeBoundingSphere();geometry.boundingSphere!.radius+=.06;
  }
  deform(offset:THREE.Vector3,relativeYaw:number):void{
    this.thigh.rotation.y=relativeYaw;
    if(offset.distanceToSquared(this.lastOffset)<1e-10)return;
    const pos=this.geometry.attributes.position;
    for(let n=0;n<pos.count;n++){
      const w=this.weights[n]!;
      if(!w)continue;
      pos.setXYZ(n,this.base[n*3]!+offset.x*w,this.base[n*3+1]!+offset.y*w,this.base[n*3+2]!+offset.z*w);
    }
    pos.needsUpdate=true;this.geometry.computeVertexNormals();
    this.thigh.position.copy(this.thighRest).add(offset);
    this.thigh.rotation.y=relativeYaw;
    this.lastOffset.copy(offset);
  }
  reset(index:FootIndex):void {
    const rest=localRestFoot(index);
    this.group.position.set(rest.x,rest.y,rest.z);
    this.group.rotation.set(0,rest.yaw,0);
    this.deform(new THREE.Vector3(),0);
  }
  pose(contact:FootContact,root:THREE.Group,index:FootIndex):void{
    const rest=localRestFoot(index);
    this.group.position.copy(root.worldToLocal(contact.position.clone()));
    const yaw=contact.yaw-root.rotation.y;
    this.group.rotation.set(0,yaw,0);
    const hip=new THREE.Vector3(rest.x,rest.y,rest.z).sub(this.group.position);
    hip.applyQuaternion(this.group.quaternion.clone().invert());
    this.deform(hip,rest.yaw-yaw);
  }
}

function buildPinkPigeonLeg(legMat: THREE.Material, clawMat: THREE.Material, featherMat: THREE.Material): PigeonFootRig {
  const leg = new THREE.Group();
  const thigh = new THREE.Mesh(new THREE.SphereGeometry(.014,16,12),featherMat);
  // Feathered shank: a soft white cone which hides the top of the pink leg.
  const cuff=thigh.geometry.attributes.position!;
  for(let i=0;i<cuff.count;i++){
    const y=cuff.getY(i)/.014,narrow=1-.42*THREE.MathUtils.smoothstep(-y,-.35,.95);
    cuff.setXYZ(i,cuff.getX(i)*narrow,cuff.getY(i),cuff.getZ(i)*narrow);
  }
  thigh.geometry.computeVertexNormals();
  thigh.scale.set(.92,1.95,1.05);
  thigh.position.set(0,-.0125,-.003);
  leg.add(thigh);
  const skin:THREE.BufferGeometry[]=[
    taperedDigit([
      new THREE.Vector3(0,-.012,-.003),new THREE.Vector3(0,-.027,-.005),
      new THREE.Vector3(0,-.043,-.004),new THREE.Vector3(0,-.053,0),
    ],.0046,.0036,true),
  ];
  const nails:THREE.BufferGeometry[]=[];
  for(const [angle,L] of PIGEON_DIGITS){
    const point=(d:number,y:number)=>new THREE.Vector3(Math.sin(angle)*d,y,Math.cos(angle)*d);
    skin.push(taperedDigit([
      point(0,-.0525),point(L*.28,-.053),point(L*.65,-.054),point(L,-.0534),
    ],.0030,.0018,true));
    nails.push(taperedDigit([
      point(L-.001,-.053),point(L+.0025,-.0524),point(L+.005,-.054),point(L+.0055,-.055),
    ],.00155,.00015,false));
  }
  let skinGeo:THREE.BufferGeometry|null=null;
  for(const [geos,mat] of [[skin,legMat],[nails,clawMat]] as const){
    const merged=mergeGeometries(geos)!;
    for(const g of geos)g.dispose();
    if(mat===legMat)skinGeo=merged;
    const mesh=new THREE.Mesh(merged,mat);
    mesh.castShadow=mesh.receiveShadow=true;leg.add(mesh);
  }
  return new PigeonFootRig(leg,thigh,skinGeo!);
}

interface EyeRig { upper: THREE.Mesh; lower: THREE.Mesh }
const LID_ROWS=8, LID_COLS=16;
function lidGeometry():THREE.BufferGeometry {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((LID_ROWS+1)*(LID_COLS+1)*3),3));
  const indices:number[]=[];
  for(let i=0;i<LID_ROWS;i++)for(let j=0;j<LID_COLS;j++){
    const k=i*(LID_COLS+1)+j;
    indices.push(k,k+1,k+LID_COLS+1,k+1,k+LID_COLS+2,k+LID_COLS+1);
  }
  g.setIndex(indices);return g;
}
/** Eyelid surfaces follow the actual curved black eye, rather than toggling
 * a floating sphere. Upper and lower meet for a complete blink. */
function poseLid(mesh:THREE.Mesh, from:number,to:number):void {
  const g=mesh.geometry, p=g.attributes.position;
  for(let i=0;i<=LID_ROWS;i++){
    const theta=THREE.MathUtils.lerp(from,to,i/LID_ROWS);
    for(let j=0;j<=LID_COLS;j++){
      const phi=j/LID_COLS*Math.PI;
      p.setXYZ(i*(LID_COLS+1)+j,.00465*Math.sin(theta)*Math.cos(phi),
        .00443*Math.cos(theta),.00218*Math.sin(theta)*Math.sin(phi)+.00030);
    }
  }
  p.needsUpdate=true;g.computeVertexNormals();
}
function updateEye(rig:EyeRig, closure:number):void {
  const open=closure<.005;
  rig.upper.visible=rig.lower.visible=!open;
  if(open)return;
  poseLid(rig.upper,0,Math.PI*.83*closure);
  poseLid(rig.lower,Math.PI*(1-.17*closure),Math.PI);
}

export class WhitePigeonOracle {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly contact=new PigeonContactRig();
  private readonly skin:PigeonSkin;
  private readonly headGroup = new THREE.Group();
  private readonly grip = new THREE.Object3D();
  /** Bill tip in the head's own frame, whatever the face scale and droop. */
  private readonly tipInHead = new THREE.Vector3();
  private readonly feet:[PigeonFootRig,PigeonFootRig];
  private readonly lowerBeak: THREE.Group;
  private readonly leftWing: THREE.Group;
  private readonly rightWing: THREE.Group;
  private heldPose:{breath:number;ruffle:number;belly:number;position:THREE.Vector3;quaternion:THREE.Quaternion}|null=null;
  private readonly wingRigs: readonly [WingRig,WingRig];
  private readonly tail:ReturnType<typeof buildTail>;
  private readonly tailGroup = new THREE.Group();
  private readonly preenPoints:[THREE.Vector3,THREE.Vector3];
  private readonly eyes: EyeRig[];
  private readonly motion:SquikyMotion;
  private readonly reducedMotion:MediaQueryList|null;
  private guideHold=0;
  private guideToIdle=0;
  private dealEntry:{fan:number;wings:{open:number;lift:number;tip:number;back:number}[];parts:{group:THREE.Object3D;position:THREE.Vector3;quaternion:THREE.Quaternion;scale:THREE.Vector3}[];blink:number;blinkRight:number;breath:number;ruffle:number;bellyRuffle:number}|null=null;
  private lastBlink=0;
  private lastBlinkRight=0;
  private lastBreath=0;
  private lastRuffle=0;
  private lastBellyRuffle=0;

  /** `lite` is the phone version: same bird, lighter coat and shading. */
  constructor(random:()=>number=Math.random,lite=false) {
    this.motion=new SquikyMotion(random);
    this.reducedMotion=typeof matchMedia==='undefined'?null:matchMedia('(prefers-reduced-motion: reduce)');
    const featherTex = buildBodyPlumageMaps();
    const featherOptions = {
      map: featherTex.albedo,
      normalMap: featherTex.normal,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: featherTex.roughness,
      roughness: 0.91,
      metalness: 0.0,
      sheen: lite?0:0.42,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#FFF6E8'),
      side: THREE.DoubleSide,
    };
    const featherMat=new PlumageMaterial(featherOptions);
    const skinMat=new PlumageMaterial({...featherOptions,vertexColors:true});

    const vaneMat = buildFlightFeatherMaterial(lite);
    const pinkBeakMat = new THREE.MeshPhysicalNodeMaterial({
      color: 0xffffff,vertexColors:true,
      roughness: 0.57,
      clearcoat: 0.15,
      clearcoatRoughness: 0.33,
    });

    const cereMat = new THREE.MeshPhysicalNodeMaterial({
      color: 0xffffff,vertexColors:true,
      roughness: 0.84,
    });

    const pinkLegMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#B4525A'),
      roughness: 0.73,
      clearcoat: 0.07,vertexColors:true,
    });

    const clawMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#D7C6B9'),
      roughness: 0.54,vertexColors:true,
    });

    const eyeMat = new THREE.MeshPhysicalNodeMaterial({
      color:0xffffff,vertexColors:true,
      roughness: 0.15,
      metalness: 0,
      clearcoat: 0.62,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.16,
    });

    const eyeRingMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#A98486'),
      roughness: 0.65,
    });

    // Legs rooted solidly inside the lower belly (y = 0.056 -> thighs penetrate belly at y = 0.070, toes kiss table at y = 0.001!)
    const leftLeg = buildPinkPigeonLeg(pinkLegMat, clawMat, featherMat);
    leftLeg.group.name='Squiky.leftFoot';leftLeg.reset(0);
    const rightLeg = buildPinkPigeonLeg(pinkLegMat, clawMat, featherMat);
    rightLeg.group.name='Squiky.rightFoot';rightLeg.reset(1);
    this.root.add(leftLeg.group,rightLeg.group);
    this.feet=[leftLeg,rightLeg];

    // Body pivot lowered to y = 0.034 so the plump belly wraps seamlessly around the feathered thighs (ZERO gap!)
    this.bodyPivot.position.set(0, 0.024, 0);
    this.root.add(this.bodyPivot);

    // Watertight sculpted plump white torso + seamless curved neck
    this.skin=new PigeonSkin(skinMat,lite?1.38:1);
    this.bodyPivot.add(this.skin.mesh);
    // Left & Right sculpted feathered wings tucked naturally along flanks
    const left=buildSculptedWing(-1, featherMat, vaneMat),right=buildSculptedWing(1, featherMat, vaneMat);
    this.wingRigs=[left.rig,right.rig];
    this.leftWing = left.group;
    this.leftWing.position.set(-0.0405, 0.066, 0.003);
    this.rightWing = right.group;
    this.rightWing.position.set(0.0405, 0.066, 0.003);
    this.bodyPivot.add(this.leftWing, this.rightWing);
    // Pick a real shoulder covert vertex on each folded wing; no dependency
    // on a particular generated vertex index or its world-space position.
    const preenPoint=(wing:THREE.Group,side:number)=>{
      const mesh=wing.getObjectByName('Squiky.foldedWingFeathers') as THREE.Mesh;
      const pos=mesh.geometry.attributes.position,desired=new THREE.Vector3(side*.0069,.0307,.0287);
      const v=new THREE.Vector3(),best=new THREE.Vector3();let distance=Infinity;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i);const d=v.distanceToSquared(desired);
        if(d<distance){distance=d;best.copy(v);}
      }
      return best;
    };
    this.preenPoints=[preenPoint(this.leftWing,-1),preenPoint(this.rightWing,1)];

    this.tailGroup.position.set(0,0.041,-0.092);
    this.tail=buildTail(vaneMat);
    this.tailGroup.add(this.tail.mesh);
    this.bodyPivot.add(this.tailGroup);

    // Neck joint below the head preserves the soft silhouette during glances.
    this.headGroup.name='Squiky.head';
    this.headGroup.position.copy(NECK_JOINT);
    this.headGroup.rotation.order='YXZ';
    this.bodyPivot.add(this.headGroup);
    const face=new THREE.Group();
    // The photographed head is barely a third of the body's width. The face
    // shrinks around the skull centre together with the upper body rings.
    const skull=new THREE.Vector3(0,.140,.030).sub(NECK_JOINT);
    face.position.set(0,.007*1.14,.002*1.14).sub(skull).multiplyScalar(HEAD_SIZE).add(skull);
    face.scale.setScalar(1.14*HEAD_SIZE);
    this.headGroup.add(face);
    const eyelidMat=new THREE.MeshStandardNodeMaterial({
      color:'#C9ABA3',roughness:.82,side:THREE.DoubleSide,
    });
    const buildEye=(side:-1|1):EyeRig=>{
      const eg=new THREE.Group();
      // Eye socket follows the lateral skull surface. Black eye and ring
      // are shallow domes, not round beads projecting out of the head.
      const axis=new THREE.Vector3(side*.93,.10,.36).normalize();
      eg.position.set(side*.0187,.0037,.0125).addScaledVector(axis,-.00082);
      eg.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),axis);
      const socket=new THREE.Mesh(new THREE.SphereGeometry(.00545,20,14),eyeRingMat);
      socket.scale.set(1,.94,.24);socket.position.z=-.00018;eg.add(socket);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.00470,.00032,10,36),eyeRingMat);
      ring.scale.y=.94;ring.position.z=.00030;ring.name='Squiky.eyeRim';eg.add(ring);
      const orb=new THREE.Mesh(buildEyeDome(),eyeMat);
      orb.scale.set(1,.94,.40);orb.position.z=.00030;orb.name='Squiky.eye';eg.add(orb);
      const upper=new THREE.Mesh(lidGeometry(),eyelidMat);
      const lower=new THREE.Mesh(lidGeometry(),eyelidMat);
      upper.name='Squiky.upperLid';lower.name='Squiky.lowerLid';
      upper.frustumCulled=lower.frustumCulled=false;
      upper.visible=lower.visible=false;
      eg.add(upper,lower);face.add(eg);
      return {upper,lower};
    };
    this.eyes=[buildEye(-1),buildEye(1)];

    // Cere and both mandibles droop together from the lower face, as in the
    // profile photograph, rather than pointing straight ahead.
    const bill=new THREE.Group(),hinge=new THREE.Vector3(0,-.003,.0235);
    bill.rotation.x=BILL_DROOP;
    bill.position.copy(hinge).sub(hinge.clone().applyEuler(bill.rotation)).add(new THREE.Vector3(0,-.0024,.0006));
    face.add(bill);
    const cere=new THREE.Mesh(buildCere(),cereMat);
    cere.position.set(0,.0003,.0257);cere.name='Squiky.cere';bill.add(cere);

    // Two anatomically tapered bill volumes with a dark narrow seam between.
    const upperBeak = new THREE.Mesh(buildBeak(true), pinkBeakMat);
    upperBeak.name='Squiky.upperBill';upperBeak.position.set(0,-.0005,.0314);
    upperBeak.castShadow=true;
    bill.add(upperBeak);
    // The contact marker lies between the tips of the two actual bill meshes.
    this.grip.position.set(0,-.0088,.0398);
    this.grip.name='Squiky.billGrip';
    bill.add(this.grip);
    // The lower bill opens around its hinge, not its own centre.
    this.lowerBeak=new THREE.Group();
    this.lowerBeak.position.set(0,-.0055,.023);
    const lower=new THREE.Mesh(buildBeak(false),pinkBeakMat);
    lower.name='Squiky.lowerBill';lower.position.set(0,0,.0078);this.lowerBeak.add(lower);
    bill.add(this.lowerBeak);
    const nostrilMat=new THREE.MeshStandardNodeMaterial({color:'#845957',roughness:.83});
    for(const side of [-1,1]){
      const nostril=new THREE.Mesh(new THREE.SphereGeometry(.00085,8,6),nostrilMat);
      nostril.scale.set(.45,.37,1.22);
      nostril.position.set(side*.0034,.0009,.0300);
      nostril.rotation.y=side*.28;nostril.name='Squiky.nostril';
      bill.add(nostril);
    }
    bill.updateMatrix();face.updateMatrix();
    this.tipInHead.copy(this.grip.position).applyMatrix4(bill.matrix).applyMatrix4(face.matrix);

    // Slight natural warm-white size scaling (~24cm real domestic pigeon height on the oak table)
    this.root.scale.setScalar(SQUIKY_PERCH.scale);
    this.root.name='Squiky';
    this.root.add(this.contact.group);
    this.root.position.set(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
    this.root.rotation.y=SQUIKY_PERCH.yaw;
    this.updateContact();
  }

  /** Follow the card's actual flight from fan to slot without walking over the spread. */
  public triggerCardPick(cardWorldPos: THREE.Vector3, slotWorldPos: THREE.Vector3): void {
    this.motion.draw(cardWorldPos,slotWorldPos);
  }

  public triggerCardTurning(position:THREE.Vector3,duration:number):void{this.motion.watchFlip(position,duration);}

  public triggerCardReveal(position: THREE.Vector3, special: boolean|'study'): void {
    this.motion.reveal(position,special);
  }

  public triggerCardStudy(position:THREE.Vector3):void {this.motion.study(position);}
  public triggerCelebrate():void { this.motion.celebrate(); }
  public triggerJoy():void { this.motion.joy(); }
  public triggerSweep():void { this.motion.sweep(); }
  public resetAttention():void {
    this.contact.group.visible=true;
    this.motion.resetAttention();
    this.guideHold=this.guideToIdle=0;
    this.dealEntry=null;
    this.restingSide=0;
    this.root.position.set(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
    this.root.rotation.y=SQUIKY_PERCH.yaw;
    this.resetFeet();
    this.updateContact();
  }
  private updateContact():void{
    this.contact.update(this.root,this.bodyPivot,this.headGroup,this.tailGroup,[this.feet[0].group,this.feet[1].group],localRestFoot(0).y,this.grip);
  }
  public disposeContact():void{this.contact.dispose();}
  private restingSide=0;
  private tuckFoot(nap:number):void{
    if(!nap)return;
    const lift=THREE.MathUtils.smoothstep(Math.abs(nap),.38,.98);
    const tucked=this.feet[nap>0?0:1].group;
    tucked.position.y+=.046*lift;
    tucked.position.x+=Math.sign(nap)*.016*lift;
    tucked.rotation.x=.66*lift;
  }
  private resetFeet():void {
    this.feet[0].reset(0);
    this.feet[1].reset(1);
  }
  /** Snapshot the real rig before a new guided sequence. Only the first
   * stationary, unattached beat blends from this; contact remains exact. */
  public beginDeal():void{
    this.motion.resetAttention();
    const parts=[this.bodyPivot,this.headGroup,this.leftWing,this.rightWing,this.tailGroup,this.lowerBeak];
    this.dealEntry={fan:this.tail.amount,wings:this.wingRigs.map(rig=>({...rig.now})),parts:parts.map(group=>({group,position:group.position.clone(),
      quaternion:group.quaternion.clone(),scale:group.scale.clone()})),blink:this.lastBlink,blinkRight:this.lastBlinkRight,
      breath:this.lastBreath,ruffle:this.lastRuffle,bellyRuffle:this.lastBellyRuffle};
  }
  private poseEyes(blink:number,blinkRight=blink):void{
    this.lastBlink=blink;this.lastBlinkRight=blinkRight;
    updateEye(this.eyes[0]!,blink);
    updateEye(this.eyes[1]!,blinkRight);
  }
  private posePlumage(breath:number,ruffle:number,bellyRuffle:number):void{
    this.lastBreath=breath;this.lastRuffle=ruffle;
    this.lastBellyRuffle=bellyRuffle;
    // Thousands of feathers follow the skin: leave them alone while she holds
    // still. The thresholds are well under a pixel, and never accumulate.
    const joint=this.headGroup,held=this.heldPose;
    if(held&&Math.abs(breath-held.breath)<.0016&&Math.abs(ruffle-held.ruffle)<.006&&Math.abs(bellyRuffle-held.belly)<.006&&
      joint.position.distanceToSquared(held.position)<2.5e-8&&joint.quaternion.angleTo(held.quaternion)<.0045)return;
    this.heldPose={breath,ruffle,belly:bellyRuffle,position:joint.position.clone(),quaternion:joint.quaternion.clone()};
    this.skin.pose(this.headGroup,breath,ruffle,bellyRuffle);
  }
  /** Solve the neck against the actual bill-tip marker, not a floating card proxy. */
  public applyDealPose(p:DealPose, billYaw=0,flight?:{open:number;wave:number;lift:number}):void {
    this.root.position.copy(p.root);
    this.root.rotation.y=p.yaw;
    this.guideHold=.16;this.guideToIdle=.30;
    // Ease both ends of the bow so a tiny change in carrying height
    // does not pitch the whole bird forward.
    const u=THREE.MathUtils.clamp((.155-p.gripY)/.153,0,1);
    const crouch=u*u*(3-2*u);
    const far=THREE.MathUtils.smoothstep(p.forward,.15,.195);
    const angle=(.55-.10*far)*crouch;
    const gait=p.gaitPhase??p.distance/.082*Math.PI*2;
    const support=p.feet?THREE.MathUtils.clamp((p.feet[0].position.y-p.feet[1].position.y)/.014,-1,1):0;
    const balance=.0025*support*p.walk;
    // Follow the moving corner with the hips while keeping both feet planted.
    const shift=.053*Math.sin(billYaw)*far*crouch;
    this.bodyPivot.position.set(balance+shift,.024+.004*crouch+.0014*p.walk*Math.sin(gait*2),
      (-.026+.033*far)*crouch);
    // Share the sagittal tilt with the head while preserving the bill angle.
    this.bodyPivot.rotation.set(.15+angle,0,-balance*12+.026*Math.sin(gait)*p.walk);
    this.bodyPivot.scale.set(1,1,1);
    const lookYaw=billYaw+(p.attached?0:(p.lookYaw??0)),lookRoll=p.attached?0:(p.lookRoll??0);
    this.headGroup.rotation.set(.06+1.17*crouch-angle,lookYaw,lookRoll,'YXZ');
    // Compute bill vector in the head's coordinate frame, then solve for the
    // head joint in the body frame. The continuous plumage follows the joint.
    const markerInHead=this.tipInHead.clone();
    const localTip=new THREE.Vector3(Math.sin(lookYaw)*p.forward/SQUIKY_PERCH.scale,
      (p.gripY-p.root.y)/SQUIKY_PERCH.scale,Math.cos(lookYaw)*p.forward/SQUIKY_PERCH.scale);
    localTip.sub(this.bodyPivot.position).applyQuaternion(this.bodyPivot.quaternion.clone().invert());
    this.headGroup.position.copy(localTip.sub(markerInHead.applyQuaternion(this.headGroup.quaternion)));
    this.lowerBeak.rotation.x=p.jaw;
    this.leftWing.rotation.set(0,0,-.04*p.walk);
    this.rightWing.rotation.set(0,0,.04*p.walk);
    this.tailGroup.rotation.set(-.38*crouch-.045*p.walk*Math.sin(gait*2),0,0);
    let blink=p.blink??0,blinkRight=blink,breath=p.breath??0,ruffle=p.ruffle??0,bellyRuffle=ruffle;
    const blend=p.entryBlend??1,entry=this.dealEntry;
    this.tail.spread(entry?(1-blend)*entry.fan:0);
    // Wings caught open fold as she sets off.
    this.contact.group.visible=!flight?.lift;
    if(flight?.open){
      const {open,wave}=flight;
      for(const wing of this.wingRigs)wing.pose(open,.53+.46*Math.sin(wave),.53+.46*Math.sin(wave-.72),0);
      this.tail.spread(.45*open);
    }else this.wingRigs.forEach((rig,i)=>{const w=entry?.wings[i];rig.pose(w?w.open*Math.max(0,1-blend):0,w?.lift??0,w?.tip??0,w?.back??0);});
    if(entry&&blend<1){
      for(const {group,position,quaternion,scale} of entry.parts){
        group.position.lerp(position,1-blend);
        group.quaternion.slerp(quaternion,1-blend);
        group.scale.lerp(scale,1-blend);
      }
      blink=THREE.MathUtils.lerp(entry.blink,blink,blend);
      blinkRight=THREE.MathUtils.lerp(entry.blinkRight,blinkRight,blend);
      breath=THREE.MathUtils.lerp(entry.breath,breath,blend);
      bellyRuffle=THREE.MathUtils.lerp(entry.bellyRuffle,bellyRuffle,blend);
      ruffle=THREE.MathUtils.lerp(entry.ruffle,ruffle,blend);
    }else this.dealEntry=null;
    this.posePlumage(breath,ruffle,bellyRuffle);
    this.root.updateMatrixWorld(true);
    if(p.feet){
      this.feet[0].pose(p.feet[0],this.root,0);
      this.feet[1].pose(p.feet[1],this.root,1);
    }else{
      this.resetFeet();
      if(entry&&blend<1)this.tuckFoot(this.restingSide*(1-blend));
    }
    if(!entry||blend>=1)this.restingSide=0;
    this.poseEyes(blink,blinkRight);
    this.updateContact();
    this.root.updateMatrixWorld(true);
  }
  /** Keep a grooming nibble close to the moving shoulder covert, without
   * applying the card-contact constraint during the reactive performance. */
  private guidePreen(signed:number,blend:number):void{
    const strength=THREE.MathUtils.smoothstep(Math.abs(signed),.55,.97)*blend;
    if(strength===0)return;
    const index=signed<0?0:1,side=signed<0?-1:1;
    const wing=index===0?this.leftWing:this.rightWing;
    const target=this.preenPoints[index]!.clone().add(new THREE.Vector3(side*.0008,.0012,0))
      .applyQuaternion(wing.quaternion).add(wing.position);
    const marker=this.tipInHead.clone()
      .applyQuaternion(this.headGroup.quaternion);
    const correction=target.sub(marker).sub(this.headGroup.position);
    this.headGroup.position.addScaledVector(correction.clampLength(0,.019),strength);
  }
  public getBillGrip():THREE.Vector3 {return this.grip.getWorldPosition(new THREE.Vector3());}
  public setVisible(visible:boolean):void {
    if(!visible && this.root.visible)this.resetAttention();
    this.root.visible=visible;
  }

  public update(dt:number, viewer:THREE.Vector3, card:THREE.Vector3|null,mode:GazeMode='live',nap=0):void {
    if(!this.root.visible)return;
    if(this.guideHold>0){this.guideHold=Math.max(0,this.guideHold-dt);return;}
    const blend=this.guideToIdle>0?1-Math.exp(-dt*15):1;
    this.guideToIdle=Math.max(0,this.guideToIdle-dt);
    this.resetFeet();
    const live=this.motion.update(dt,viewer,card,{x:this.root.position.x,y:this.root.position.y,z:this.root.position.z,yaw:this.root.rotation.y},mode,this.reducedMotion?.matches??false);
    this.restingSide=nap;
    const rest=Math.abs(nap);
    const p=rest?{...live}:live;
    if(rest){
      // Move the breast over the supporting leg before drawing the other
      // foot into the feathers. Reverse the order on waking.
      this.tuckFoot(nap);
      const mix=(v:number,target:number)=>THREE.MathUtils.lerp(v,target,rest);
      p.bodyRoll=mix(p.bodyRoll,-.045*Math.sign(nap));
      p.bodyPitch=mix(p.bodyPitch,.06);
      p.headYaw=mix(p.headYaw,-.62*Math.sign(nap));
      p.headPitch=mix(p.headPitch,.28);
      p.headRoll=mix(p.headRoll,.14*Math.sign(nap));
      p.headLift=mix(p.headLift,-.017);
      p.headReach=mix(p.headReach,-.012);
      p.blink=mix(p.blink,1);p.blinkRight=mix(p.blinkRight,1);
      p.wingOpen*=1-rest;p.stretch*=1-rest;p.preen*=1-rest;
      p.leftWing*=1-rest;p.rightWing*=1-rest;p.jaw*=1-rest;
      p.ruffle=mix(p.ruffle,.22);p.bellyRuffle=mix(p.bellyRuffle,.22);
    }
    const rot=(group:THREE.Group,x:number,y:number,z:number,order:THREE.EulerOrder='XYZ')=>{
      group.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z,order)),blend);
    };
    this.bodyPivot.position.lerp(new THREE.Vector3(.018*nap,.024+p.bodyLift-.008*rest,0),blend);
    rot(this.bodyPivot,p.bodyPitch,p.bodyYaw,p.bodyRoll,'YXZ');
    // The bill, eyes and wings must not expand and contract with the breast.
    this.bodyPivot.scale.lerp(new THREE.Vector3(1,1,1),blend);
    this.headGroup.position.lerp(new THREE.Vector3(0,NECK_JOINT.y+p.headLift,NECK_JOINT.z+p.headReach),blend);
    rot(this.headGroup,p.headPitch,p.headYaw,p.headRoll,'YXZ');
    rot(this.leftWing,0,-p.leftWing*.32,-p.leftWing);
    rot(this.rightWing,0,p.rightWing*.32,p.rightWing);
    this.wingRigs.forEach((rig,i)=>{
      const own=Math.max(0,i?p.stretch:-p.stretch),share=own/Math.max(1e-6,own+p.wingOpen),mix=THREE.MathUtils.lerp;
      rig.pose(Math.max(own,p.wingOpen),mix(p.wingLift,-.04,share),mix(p.wingTip,-.10,share),own>0?share:0);
    });
    this.guidePreen(p.preen,blend);
    this.posePlumage(THREE.MathUtils.lerp(this.lastBreath,p.breastBreath,blend),
      THREE.MathUtils.lerp(this.lastRuffle,p.ruffle,blend),
      THREE.MathUtils.lerp(this.lastBellyRuffle,p.bellyRuffle,blend));
    this.lowerBeak.rotation.x=THREE.MathUtils.lerp(this.lowerBeak.rotation.x,p.jaw,blend);
    rot(this.tailGroup,p.tailPitch,p.tailYaw,0);
    this.tail.spread(p.tailFan);
    this.poseEyes(THREE.MathUtils.lerp(this.lastBlink,p.blink,blend),THREE.MathUtils.lerp(this.lastBlinkRight,p.blinkRight,blend));
    this.updateContact();
  }
}
