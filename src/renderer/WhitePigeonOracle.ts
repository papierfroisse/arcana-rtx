/**
 * Squiky — a procedural white domestic pigeon, based on the owner's photos.
 * Anatomy and materials are local, with planted feet and a neck-led performance
 * driven by SquikyMotion. No external model or animation downloads.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SquikyMotion, SQUIKY_PERCH } from './SquikyMotion.ts';
import type { DealPose } from './SquikyDeal.ts';

function buildFeatherPBRTextures(): { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const S = 512;
  const alb = document.createElement('canvas');
  alb.width = S;
  alb.height = S;
  const ctx = alb.getContext('2d')!;

  const norm = document.createElement('canvas');
  norm.width = S;
  norm.height = S;
  const nCtx = norm.getContext('2d')!;

  const rgh = document.createElement('canvas');
  rgh.width = S;
  rgh.height = S;
  const rCtx = rgh.getContext('2d')!;

  // Warm snowy-white plumage base (slightly ivory in recesses so firelight & sunlight look velvety, never flat!)
  ctx.fillStyle = '#F4F2EE';
  ctx.fillRect(0, 0, S, S);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#B8B8B8';
  rCtx.fillRect(0, 0, S, S);

  // Overlapping soft scalloped contour feathers (real pigeon neck & breast texture)
  const rows = 36;
  const cols = 25;
  const rowY=(r:number)=>S*(.55*(r/rows)+.45*(r/rows)**2);
  const rw=S/cols;

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const seed = Math.sin(r*83.1+c*41.7)*43758.5453;
      const rand = seed-Math.floor(seed);
      const cx = (c + (r % 2) * 0.5 + (rand-.5)*.24) * rw;
      const rh=rowY(r+1)-rowY(r);
      const cy = rowY(r)+(rand-.5)*.29*rh;
      const tone = 239 + Math.round(rand*11);

      // Soft shadowed feather scallop edge
      const g = ctx.createRadialGradient(cx, cy - rh * 0.15, rw * 0.1, cx, cy, rw * 0.68);
      g.addColorStop(0, `rgb(${tone}, ${tone - 2}, ${tone - 5})`);
      g.addColorStop(0.78, `rgb(${tone - 4}, ${tone - 5}, ${tone - 7})`);
      g.addColorStop(1, `rgba(${tone - 14}, ${tone - 16}, ${tone - 18}, 0.55)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw * .58, rh * .87, (rand-.5)*.18, 0, Math.PI * 2);
      ctx.fill();

      // Very fine oblique barbs, softened toward the feather edge.
      ctx.save();
      ctx.clip();
      ctx.lineWidth = r<10 ? .38 : .55;
      for(let f=-4;f<=4;f++){
        const fy=cy+f*rh*.17;
        ctx.strokeStyle=f%2?'rgba(130,123,116,.10)':'rgba(255,255,255,.25)';
        ctx.beginPath();ctx.moveTo(cx-rw*.49,fy-rh*.22);
        ctx.quadraticCurveTo(cx-rw*.20,fy-rh*.10,cx,fy);
        ctx.quadraticCurveTo(cx+rw*.20,fy-rh*.10,cx+rw*.49,fy-rh*.22);
        ctx.stroke();
      }
      ctx.restore();

      // Corresponding normal-map scallop curvature
      const ng = nCtx.createLinearGradient(cx - rw * 0.5, cy - rh * 0.5, cx + rw * 0.5, cy + rh * 0.7);
      ng.addColorStop(0, 'rgb(115, 142, 252)');
      ng.addColorStop(0.5, 'rgb(128, 128, 255)');
      ng.addColorStop(1, 'rgb(141, 112, 250)');
      nCtx.fillStyle = ng;
      nCtx.beginPath();
      nCtx.ellipse(cx, cy, rw * 0.58, rh * 0.8, 0, 0, Math.PI * 2);
      nCtx.fill();

      // Satin barbule roughness variation
      rCtx.fillStyle = r % 2 === 0 ? '#AEAEAE' : '#BEBEBE';
      rCtx.beginPath();
      rCtx.ellipse(cx, cy, rw * 0.52, rh * 0.72, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const albedo = new THREE.CanvasTexture(alb);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(1, 1);
  albedo.anisotropy=4;

  const normal = new THREE.CanvasTexture(norm);
  normal.colorSpace = THREE.NoColorSpace;
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(1, 1);
  normal.anisotropy=4;

  const roughness = new THREE.CanvasTexture(rgh);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(1, 1);
  roughness.anisotropy=4;

  return { albedo, normal, roughness };
}

/**
 * A single watertight loft from breast through crown, including the neck.
 * The upper rings are deformed with the head joint, so the neck cannot
 * separate from a rigid ball-shaped skull. CPU deformation touches only
 * those rings, keeps the same material and avoids extra shader variants.
 */
const NECK_JOINT=new THREE.Vector3(0,.144,.027);
class PigeonSkin {
  readonly mesh:THREE.Mesh;
  private readonly base:Float32Array;
  private readonly normals:Float32Array;
  private readonly weights:Float32Array;
  private readonly v=new THREE.Vector3();
  private readonly n=new THREE.Vector3();
  private readonly transformed=new THREE.Vector3();
  private readonly warpedNormal=new THREE.Vector3();

  constructor(material:THREE.Material){
    // Dimensions are in metres after conversion from mm. The uppermost
    // rings describe the forehead, cheeks and round crown of Squiky.
    const profile=[
      [0,0,0,-8],[6,26,38,-10],[17,44,62,-13],[35,57,82,-17],
      [54,61,92,-18],[68,59,87,-14],[84,53,71,-2],[100,42,52,10],
      [116,31,35,22],[128,25,28,27],[139,24,28,29],
      [148,25,31,29],[156,24.5,30,29],[164,22,25,28],
      [171,17,19,27],[176,10,12,26],[178,0,0,26],
    ];
    const curve=new THREE.CatmullRomCurve3(profile.map(([y,x,z])=>new THREE.Vector3(x,y,z)));
    const shift=new THREE.CatmullRomCurve3(profile.map(([y,,,d])=>new THREE.Vector3(d,y,0)));
    const radial=48,vertical=52;
    const geo=new THREE.SphereGeometry(1,radial,vertical);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=1-Math.floor(i/(radial+1))/vertical;
      const theta=(i%(radial+1))*Math.PI*2/radial;
      const r=curve.getPoint(u);
      pos.setXYZ(i,-Math.max(0,r.x)*Math.cos(theta)*.001,r.y*.001,(Math.max(0,r.z)*Math.sin(theta)+shift.getPoint(u).x)*.001);
    }
    geo.computeVertexNormals();
    this.base=new Float32Array(pos.array);
    this.normals=new Float32Array(geo.attributes.normal.array);
    this.weights=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      const w=THREE.MathUtils.clamp((pos.getY(i)-.109)/.036,0,1);
      this.weights[i]=w*w*(3-2*w);
    }
    (pos as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    (geo.attributes.normal as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    // Fixed conservative bounds accommodate every supported head pose.
    geo.computeBoundingSphere();geo.boundingSphere!.radius+=.035;
    this.mesh=new THREE.Mesh(geo,material);
    this.mesh.name='Squiky.continuousPlumage';
    this.mesh.castShadow=this.mesh.receiveShadow=true;
  }
  pose(joint:THREE.Group):void{
    const p=this.mesh.geometry.attributes.position,n=this.mesh.geometry.attributes.normal;
    for(let i=0;i<this.weights.length;i++){
      const w=this.weights[i];if(w===0)continue;
      this.v.fromArray(this.base,i*3);
      this.transformed.copy(this.v).sub(NECK_JOINT).applyQuaternion(joint.quaternion).add(joint.position);
      this.v.lerp(this.transformed,w);
      p.setXYZ(i,this.v.x,this.v.y,this.v.z);
      this.n.fromArray(this.normals,i*3);
      this.warpedNormal.copy(this.n).applyQuaternion(joint.quaternion);
      this.n.lerp(this.warpedNormal,w).normalize();
      n.setXYZ(i,this.n.x,this.n.y,this.n.z);
    }
    p.needsUpdate=n.needsUpdate=true;
  }
}

/**
 * A single vane map used by all flight feathers. Coordinates run from
 * root (v=0) to tip (v=1), with a subtle rachis and slanted fine barbs.
 * No baked direct light or external asset is needed.
 */
function buildFlightFeatherMaterial(): THREE.MeshPhysicalNodeMaterial {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  const g=ctx.createLinearGradient(0,0,256,0);
  g.addColorStop(0,'#dcdad4');g.addColorStop(.15,'#eeece6');
  g.addColorStop(.48,'#fcfaf5');g.addColorStop(.51,'#e2dfd8');
  g.addColorStop(.56,'#f9f7f1');g.addColorStop(.88,'#f0eee9');g.addColorStop(1,'#d8d6d1');
  ctx.fillStyle=g;ctx.fillRect(0,0,256,512);
  for(let n=0;n<150;n++){
    const y=n*3.7;
    ctx.strokeStyle=n%3===0?'rgba(130,123,114,.14)':'rgba(255,255,255,.25)';
    ctx.lineWidth=n%3===0?.85:1.2;
    ctx.beginPath();ctx.moveTo(0,y-32);ctx.quadraticCurveTo(85,y-12,128,y);
    ctx.quadraticCurveTo(178,y-12,256,y-32);ctx.stroke();
  }
  ctx.strokeStyle='rgba(255,255,255,.53)';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(128,500);ctx.lineTo(128,10);ctx.stroke();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshPhysicalNodeMaterial({
    map, color:0xffffff,roughness:.72,metalness:0,sheen:.55,sheenRoughness:.65,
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
  const along=18,across=8;
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let i=0;i<=along;i++){
    const t=i/along;
    // Rapid broadening at the buried quill, then narrowing toward the tip.
    const taper=Math.max(.018,Math.pow(Math.sin(Math.PI*t),.47)*(.9+.15*t));
    for(let j=0;j<=across;j++){
      const acrossU=j/across, v=acrossU*2-1;
      const p=surface(t*length,v*width*.5*taper,t);
      positions.push(p.x,p.y,p.z);uv.push(acrossU,t);
      const edge=1-.065*Math.pow(Math.abs(v),4);
      const root=.91+.09*Math.min(1,t*3.5);
      const shade=edge*root*(.965+.035*Math.sin(seed*3.7));
      colors.push(shade,shade,shade);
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

function buildSculptedWing(side:-1|1,bodyMat:THREE.Material,vaneMat:THREE.Material):THREE.Group {
  const wing=new THREE.Group();
  // A continuous folded shoulder volume, with flight feathers following its
  // surface instead of protruding as a collection of separate round shapes.
  const shell=new THREE.SphereGeometry(1,28,20);
  const a=shell.attributes.position;
  for(let n=0;n<a.count;n++){
    const x=a.getX(n),y=a.getY(n),z=a.getZ(n);
    const depth=.030+.031*z;
    a.setXYZ(n,side*(.004+x*.020),y*.035-.007+z*.016,z*.083-.026);
    // Keep trailing portion slimmer, naturally following the rump.
    if(z<0)a.setX(n,a.getX(n)*(.94+depth*2));
  }
  if(side===-1){
    const idx=shell.index!;
    for(let n=0;n<idx.count;n+=3){
      const t=idx.getX(n+1);idx.setX(n+1,idx.getX(n+2));idx.setX(n+2,t);
    }
  }
  shell.computeVertexNormals();
  const shoulder=new THREE.Mesh(shell,bodyMat);
  shoulder.castShadow=shoulder.receiveShadow=true;wing.add(shoulder);
  const plumes:THREE.BufferGeometry[]=[];
  const surfaceX=(y:number,z:number)=>{
    const u=(z+.026)/.083;
    const v=(y+.007-u*.016)/.035;
    return .004+.020*Math.sqrt(Math.max(0,1-u*u-v*v));
  };
  const plume=(y0:number,z0:number,y1:number,z1:number,width:number,level:number,seed:number)=>{
    const dy=y1-y0,dz=z1-z0,L=Math.hypot(dy,dz);
    const ny=-dz/L,nz=dy/L;
    plumes.push(buildVane(L,width,(_u,v,t)=>{
      const y=y0+dy*t+ny*v, z=z0+dz*t+nz*v;
      const root=-.0038*(1-Math.min(1,t*4));
      const camber=.0008*Math.sin(Math.PI*t)*(1-Math.pow(Math.abs(v)/(width*.5),2));
      return new THREE.Vector3(side*(surfaceX(y,z)+level+root+camber),y,z);
    },seed));
  };
  // Long primaries, laid side by side toward the tail. The lower tips step
  // progressively rather than making an arbitrary fan hanging off the body.
  for(let f=0;f<8;f++){
    const t=f/7;
    plume(-.026+.037*t,.031-.021*t,-.041+.026*t,-.069-.049*t,.017,.0012,f);
  }
  // Secondary coverts hide the quills of the flight feathers.
  for(let f=0;f<7;f++){
    const t=f/6;
    plume(.020+.005*Math.sin(t*Math.PI),.042-.076*t,-.016+.006*t,-.016-.067*t,.020,.0019,10+f);
  }
  // Shorter overlapping scapulars on the curved shoulder.
  for(let f=0;f<6;f++){
    const t=f/5;
    plume(.032-.007*t,.036-.071*t,.009-.002*t,.003-.067*t,.018,.0025,19+f);
  }
  const combined=mergeGeometries(plumes);
  for(const geo of plumes)geo.dispose();
  if(combined){
    const mesh=new THREE.Mesh(combined,vaneMat);
    mesh.castShadow=mesh.receiveShadow=true;wing.add(mesh);
  }
  return wing;
}

/** Folded tail rectrices taper behind the rounded rump, sitting above the tabletop. */
function buildTail(vaneMat:THREE.Material):THREE.Mesh {
  const feathers:THREE.BufferGeometry[]=[];
  for(let f=-4;f<=4;f++){
    const L=.090-Math.abs(f)*.004;
    feathers.push(buildVane(L,.022,(u,v,t)=>new THREE.Vector3(
      f*.004+f*.004*t+v,
      -.018*t + .0021*Math.sin(t*Math.PI)*(1-Math.abs(v)/.011) + .002*(4-Math.abs(f))/4,
      -u,
    ),30+f));
  }
  const geo=mergeGeometries(feathers)!;
  for(const g of feathers)g.dispose();
  const tail=new THREE.Mesh(geo,vaneMat);
  tail.castShadow=tail.receiveShadow=true;
  return tail;
}

/** Curved profile of the pointed pale pink bill, with a round base and gently hooked tip. */
function buildBeak(upper:boolean):THREE.BufferGeometry {
  const shape=new THREE.SphereGeometry(1,24,14);
  const p=shape.attributes.position;
  for(let n=0;n<p.count;n++){
    const z=p.getZ(n);
    const t=(z+1)*.5;
    const width=(upper?.0055:.0047)*(1-.42*t);
    const h=(upper?.0058:.0034)*(1-.30*t);
    p.setXYZ(n,p.getX(n)*width,p.getY(n)*h-.003*t*t,z*.0105);
  }
  shape.computeVertexNormals();
  return shape;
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

function buildPinkPigeonLeg(legMat: THREE.Material, clawMat: THREE.Material, featherMat: THREE.Material): THREE.Group {
  const leg = new THREE.Group();
  const thigh = new THREE.Mesh(new THREE.SphereGeometry(.014,16,12),featherMat);
  thigh.scale.set(.78,1.42,.84);
  thigh.position.set(0,-.006,-.003);
  leg.add(thigh);
  const skin:THREE.BufferGeometry[]=[
    taperedDigit([
      new THREE.Vector3(0,-.012,-.003),new THREE.Vector3(0,-.027,-.005),
      new THREE.Vector3(0,-.043,-.004),new THREE.Vector3(0,-.053,0),
    ],.0040,.0029,true),
  ];
  const nails:THREE.BufferGeometry[]=[];
  const digits=[[-.62,.023],[0,.028],[.62,.023],[Math.PI-.3,.017]];
  for(const [angle,L] of digits){
    const point=(d:number,y:number)=>new THREE.Vector3(Math.sin(angle)*d,y,Math.cos(angle)*d);
    skin.push(taperedDigit([
      point(0,-.0525),point(L*.28,-.053),point(L*.65,-.054),point(L,-.0534),
    ],.0026,.00155,true));
    nails.push(taperedDigit([
      point(L-.001,-.053),point(L+.0025,-.0524),point(L+.005,-.054),point(L+.0055,-.055),
    ],.00155,.00015,false));
  }
  for(const [geos,mat] of [[skin,legMat],[nails,clawMat]] as const){
    const merged=mergeGeometries(geos)!;
    for(const g of geos)g.dispose();
    const mesh=new THREE.Mesh(merged,mat);
    mesh.castShadow=mesh.receiveShadow=true;leg.add(mesh);
  }
  return leg;
}

interface EyeRig { upper: THREE.Mesh; lower: THREE.Mesh; glint: THREE.Mesh }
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
      p.setXYZ(i*(LID_COLS+1)+j,.00489*Math.sin(theta)*Math.cos(phi),
        .00461*Math.cos(theta),.00274*Math.sin(theta)*Math.sin(phi)+.00035);
    }
  }
  p.needsUpdate=true;g.computeVertexNormals();
}
function updateEye(rig:EyeRig, closure:number):void {
  const open=closure<.005;
  rig.upper.visible=rig.lower.visible=!open;
  rig.glint.visible=closure<.68;
  if(open)return;
  poseLid(rig.upper,0,Math.PI*.83*closure);
  poseLid(rig.lower,Math.PI*(1-.17*closure),Math.PI);
}

export class WhitePigeonOracle {
  public readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly shadow: THREE.Mesh;
  private readonly skin:PigeonSkin;
  private readonly headGroup = new THREE.Group();
  private readonly grip = new THREE.Object3D();
  private readonly feet:THREE.Group[];
  private readonly lowerBeak: THREE.Group;
  private readonly leftWing: THREE.Group;
  private readonly rightWing: THREE.Group;
  private readonly tailGroup = new THREE.Group();
  private readonly eyes: EyeRig[];
  private readonly motion = new SquikyMotion();

  constructor() {
    const featherTex = buildFeatherPBRTextures();
    const featherMat = new THREE.MeshPhysicalNodeMaterial({
      map: featherTex.albedo,
      normalMap: featherTex.normal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: featherTex.roughness,
      roughness: 0.91,
      metalness: 0.0,
      sheen: 0.42,
      sheenRoughness: 0.66,
      sheenColor: new THREE.Color('#FFF6E8'),
      side: THREE.DoubleSide,
    });

    const vaneMat = buildFlightFeatherMaterial();
    const pinkBeakMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#DBA69C'),
      roughness: 0.48,
      clearcoat: 0.20,
      clearcoatRoughness: 0.25,
    });

    const cereMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#EAD6D1'),
      roughness: 0.62,
    });

    const pinkLegMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#B97175'),
      roughness: 0.73,
      clearcoat: 0.07,vertexColors:true,
    });

    const clawMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#D7C6B9'),
      roughness: 0.54,vertexColors:true,
    });

    const eyeMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#100b0b'),
      roughness: 0.16,
      metalness: 0,
      clearcoat: 0.68,
      clearcoatRoughness: 0.10,
      envMapIntensity: 0.85,
    });

    const eyeRingMat = new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color('#C7A39F'),
      roughness: 0.65,
    });

    // Legs rooted solidly inside the lower belly (y = 0.056 -> thighs penetrate belly at y = 0.070, toes kiss table at y = 0.001!)
    const leftLeg = buildPinkPigeonLeg(pinkLegMat, clawMat, featherMat);
    leftLeg.name='Squiky.leftFoot';leftLeg.position.set(-.022,.056,.005);
    leftLeg.rotation.y=-.12;
    const rightLeg = buildPinkPigeonLeg(pinkLegMat, clawMat, featherMat);
    rightLeg.name='Squiky.rightFoot';rightLeg.position.set(.022,.056,-.004);
    rightLeg.rotation.y=.10;
    this.root.add(leftLeg,rightLeg);
    this.feet=[leftLeg,rightLeg];

    // Body pivot lowered to y = 0.034 so the plump belly wraps seamlessly around the feathered thighs (ZERO gap!)
    this.bodyPivot.position.set(0, 0.024, 0);
    this.root.add(this.bodyPivot);

    // Watertight sculpted plump white torso + seamless curved neck
    this.skin=new PigeonSkin(featherMat);
    this.bodyPivot.add(this.skin.mesh);

    // Left & Right sculpted feathered wings tucked naturally along flanks
    this.leftWing = buildSculptedWing(-1, featherMat, vaneMat);
    this.leftWing.position.set(-0.041, 0.067, 0.006);
    this.rightWing = buildSculptedWing(1, featherMat, vaneMat);
    this.rightWing.position.set(0.041, 0.067, 0.006);
    this.bodyPivot.add(this.leftWing, this.rightWing);

    this.tailGroup.position.set(0,0.036,-0.096);
    this.tailGroup.add(buildTail(vaneMat));
    this.bodyPivot.add(this.tailGroup);

    // Neck joint below the head preserves the soft silhouette during glances.
    this.headGroup.name='Squiky.head';
    this.headGroup.position.set(0,.144,.027);
    this.headGroup.rotation.order='YXZ';
    this.bodyPivot.add(this.headGroup);
    const face=new THREE.Group();
    face.position.set(0,.007*1.14,.002*1.14);
    face.scale.setScalar(1.14);
    this.headGroup.add(face);
    const eyelidMat=new THREE.MeshStandardNodeMaterial({
      color:'#CBB2AD',roughness:.78,side:THREE.DoubleSide,
    });
    const glintMat=new THREE.MeshBasicNodeMaterial({color:'#fff5e3'});
    const buildEye=(side:-1|1):EyeRig=>{
      const eg=new THREE.Group();
      // Eye socket follows the lateral skull surface. Black eye and ring
      // are shallow domes, not round beads projecting out of the head.
      eg.position.set(side*.01815,.0033,.0142);
      eg.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),
        new THREE.Vector3(side*.85,.13,.51).normalize());
      const socket=new THREE.Mesh(new THREE.SphereGeometry(.0053,16,12),eyeRingMat);
      socket.scale.set(1,.95,.32);socket.position.z=-.00015;eg.add(socket);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.00474,.00050,8,24),eyeRingMat);
      ring.scale.y=.94;ring.position.z=.00065;eg.add(ring);
      const orb=new THREE.Mesh(new THREE.SphereGeometry(.00469,20,16),eyeMat);
      orb.scale.set(1,.94,.52);orb.position.z=.00035;eg.add(orb);
      const glint=new THREE.Mesh(new THREE.SphereGeometry(.00040,8,6),glintMat);
      glint.scale.set(.78,1,.65);glint.position.set(-.0014,.0016,.00255);eg.add(glint);
      const upper=new THREE.Mesh(lidGeometry(),eyelidMat);
      const lower=new THREE.Mesh(lidGeometry(),eyelidMat);
      upper.name='Squiky.upperLid';lower.name='Squiky.lowerLid';
      upper.frustumCulled=lower.frustumCulled=false;
      upper.visible=lower.visible=false;
      eg.add(upper,lower);face.add(eg);
      return {upper,lower,glint};
    };
    this.eyes=[buildEye(-1),buildEye(1)];

    // Signature soft powdery-pink heart-shaped cere at top of beak
    for (const s of [-1, 1]) {
      const cere = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 10, 10), cereMat);
      cere.scale.set(0.95, 0.72, 1.15);
      cere.position.set(s * 0.0032, 0.0018, 0.0245);
      face.add(cere);
    }

    // Two anatomically tapered bill volumes with a dark narrow seam between.
    const upperBeak = new THREE.Mesh(buildBeak(true), pinkBeakMat);
    upperBeak.position.set(0,-.0005,.033);
    upperBeak.castShadow=true;
    face.add(upperBeak);
    // The contact marker lies between the tips of the two actual bill meshes.
    this.grip.position.set(0,-.004,.043);
    this.grip.name='Squiky.billGrip';
    face.add(this.grip);
    // The lower bill opens around its hinge, not its own centre.
    this.lowerBeak=new THREE.Group();
    this.lowerBeak.position.set(0,-.0055,.023);
    const lower=new THREE.Mesh(buildBeak(false),pinkBeakMat);
    lower.position.set(0,-.0005,.009);this.lowerBeak.add(lower);
    face.add(this.lowerBeak);
    const nostrilMat=new THREE.MeshBasicNodeMaterial({color:'#8c625f'});
    for(const side of [-1,1]){
      const nostril=new THREE.Mesh(new THREE.SphereGeometry(.00085,8,6),nostrilMat);
      nostril.scale.set(.45,.7,1.3);
      nostril.position.set(side*.0038,.0016,.0282);
      face.add(nostril);
    }

    // Slight natural warm-white size scaling (~24cm real domestic pigeon height on the oak table)
    this.root.scale.setScalar(SQUIKY_PERCH.scale);
    this.root.name='Squiky';
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d')!;
    const shade=ctx.createRadialGradient(48,48,0,48,48,48);
    shade.addColorStop(0,'rgba(9,5,3,.8)');
    shade.addColorStop(.45,'rgba(9,5,3,.47)');
    shade.addColorStop(1,'rgba(9,5,3,0)');
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,96,96);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(.21,.29),
      new THREE.MeshBasicNodeMaterial({map:new THREE.CanvasTexture(canvas), transparent:true, depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2;
    this.root.add(this.shadow);
    this.root.position.set(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
    this.root.rotation.y=SQUIKY_PERCH.yaw;
    this.shadow.position.y=(.0026-SQUIKY_PERCH.y)/SQUIKY_PERCH.scale;
  }

  /** Follow the card's actual flight from fan to slot without walking over the spread. */
  public triggerCardPick(cardWorldPos: THREE.Vector3, slotWorldPos: THREE.Vector3): void {
    this.motion.draw(cardWorldPos,slotWorldPos);
  }

  public triggerCardReveal(position: THREE.Vector3, special: boolean|'study'): void {
    this.motion.reveal(position,special);
  }

  public triggerCardStudy(position:THREE.Vector3):void {this.motion.study(position);}
  public triggerCelebrate():void { this.motion.celebrate(); }
  public resetAttention():void {
    this.motion.resetAttention();
    this.root.position.set(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
    this.root.rotation.y=SQUIKY_PERCH.yaw;
    this.resetFeet();
  }
  private resetFeet():void {
    this.feet[0]!.position.set(-.022,.056,.005);
    this.feet[1]!.position.set(.022,.056,-.004);
  }
  /** Solve the neck against the actual bill-tip marker, not a floating card proxy. */
  public applyDealPose(p:DealPose):void {
    this.root.position.copy(p.root);
    this.root.rotation.y=p.yaw;
    const crouch=THREE.MathUtils.clamp((.155-p.gripY)/.153,0,1);
    const gait=p.distance/.082*Math.PI*2;
    this.bodyPivot.position.set(0,.024+.009*crouch,0);
    this.bodyPivot.rotation.set(.24+.42*crouch,0,.036*Math.sin(gait)*p.walk);
    this.bodyPivot.scale.set(1,1,1);
    this.headGroup.rotation.set(.14+.60*crouch,0,0,'YXZ');
    // Compute bill vector in the head's coordinate frame, then solve for the
    // head joint in the body frame. The continuous plumage follows the joint.
    const markerInHead=this.grip.position.clone().multiplyScalar(1.14).add(new THREE.Vector3(0,.007*1.14,.002*1.14));
    const localTip=new THREE.Vector3(0,(p.gripY-p.root.y)/SQUIKY_PERCH.scale,p.forward/SQUIKY_PERCH.scale);
    localTip.sub(this.bodyPivot.position).applyQuaternion(this.bodyPivot.quaternion.clone().invert());
    this.headGroup.position.copy(localTip.sub(markerInHead.applyQuaternion(this.headGroup.quaternion)));
    this.skin.pose(this.headGroup);
    this.lowerBeak.rotation.x=p.jaw;
    this.leftWing.rotation.set(0,0,-.04*p.walk);
    this.rightWing.rotation.set(0,0,.04*p.walk);
    this.tailGroup.rotation.x=-.22*crouch;
    for(let n=0;n<2;n++){
      const phase=gait+n*Math.PI;
      const foot=this.feet[n]!;
      foot.position.set(n===0?-.022:.022,.056+Math.max(0,Math.sin(phase))*.012*p.walk,
        (n===0?.005:-.004)+Math.cos(phase)*.020*p.walk);
    }
    for(const eye of this.eyes)updateEye(eye,0);
    this.root.updateMatrixWorld(true);
  }
  public getBillGrip():THREE.Vector3 {return this.grip.getWorldPosition(new THREE.Vector3());}
  public setVisible(visible:boolean):void {
    if(!visible && this.root.visible)this.resetAttention();
    this.root.visible=visible;
  }

  public update(dt:number, viewer:THREE.Vector3, card:THREE.Vector3|null):void {
    if(!this.root.visible)return;
    this.resetFeet();
    const p=this.motion.update(dt,viewer,card);
    this.bodyPivot.position.y=.024+p.bodyLift;
    this.bodyPivot.rotation.set(p.bodyPitch,p.bodyYaw,p.bodyRoll,'YXZ');
    this.bodyPivot.scale.set(1+p.breastBreath*.65,1,1+p.breastBreath);
    this.headGroup.position.set(0,.144+p.headLift,.027+p.headReach);
    this.headGroup.rotation.set(p.headPitch,p.headYaw,p.headRoll,'YXZ');
    this.skin.pose(this.headGroup);
    this.lowerBeak.rotation.x=p.jaw;
    this.leftWing.rotation.set(0,-p.leftWing*.32,-p.leftWing);
    this.rightWing.rotation.set(0,p.rightWing*.32,p.rightWing);
    this.tailGroup.rotation.x=p.tailPitch;
    for(const eye of this.eyes)updateEye(eye,p.blink);
  }
}
