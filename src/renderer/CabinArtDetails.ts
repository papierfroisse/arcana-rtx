/** Lightweight, deterministic meshes/texture detail for the original forest cabin.
 * Architectural batches share materials rather than adding a draw call per stone.
 */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function hash(x:number,y:number,seed:number):number {
  const v=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;
  return v-Math.floor(v);
}
function noise(x:number,y:number,seed:number):number{
  const a=Math.floor(x),b=Math.floor(y);
  let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(a,b,seed),hash(a+1,b,seed),u),
    THREE.MathUtils.lerp(hash(a,b+1,seed),hash(a+1,b+1,seed),u),v);
}

/** Stone grain in a small shared image: coarse erosion, mineral speckles,
 * and a matching tangent-space detail normal map. No network request. */
export function createQuarriedStoneMaterial():THREE.MeshPhysicalNodeMaterial{
  const N=256,heights=new Float32Array(N*N);
  const a=document.createElement('canvas'),n=document.createElement('canvas');
  a.width=a.height=n.width=n.height=N;
  const ac=a.getContext('2d')!,nc=n.getContext('2d')!;
  const albedo=ac.createImageData(N,N),normal=nc.createImageData(N,N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x;
    const broad=noise(x/54,y/54,4);
    const grit=noise(x/9,y/9,7);
    const fleck=hash(x,y,9);
    const vein=Math.abs(noise(x/32+noise(x/80,y/83,3)*2,y/24,12)-.5);
    heights[i]=broad*.35+grit*.40+fleck*.12;
    const shade=153+(broad-.5)*43+(grit-.5)*32+(fleck-.5)*20-(vein<.019?17:0);
    albedo.data.set([shade*1.04,shade,shade*.94,255],i*4);
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const at=(xx:number,yy:number)=>heights[(yy+N)%N*N+(xx+N)%N];
    const dx=(at(x-1,y)-at(x+1,y))*2.2,dy=(at(x,y+1)-at(x,y-1))*2.2;
    const l=Math.hypot(dx,dy,1);
    normal.data.set([(dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(1/l*.5+.5)*255,255],(y*N+x)*4);
  }
  ac.putImageData(albedo,0,0);nc.putImageData(normal,0,0);
  const map=new THREE.CanvasTexture(a);map.colorSpace=THREE.SRGBColorSpace;
  const normalMap=new THREE.CanvasTexture(n);
  map.wrapS=map.wrapT=normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;
  return new THREE.MeshPhysicalNodeMaterial({
    map,normalMap,normalScale:new THREE.Vector2(.80,.80),roughness:.94,metalness:0,
    vertexColors:true,
  });
}

function tintGeometry(g:THREE.BufferGeometry,tint:THREE.Color):void{
  const pos=g.attributes.position;
  const color=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const shadow=.93+.07*Math.sin(pos.getX(i)*25+pos.getY(i)*30+pos.getZ(i)*18);
    color.set([tint.r*shadow,tint.g*shadow,tint.b*shadow],i*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(color,3));
}

export function mergeArtBatch(parts:THREE.BufferGeometry[],material:THREE.Material):THREE.Mesh{
  // Extruded wedges and rounded blocks are non-indexed. Convert any indexed
  // source to the same layout so mergeGeometries has consistent attributes.
  const norm=parts.map(g=>g.index?g.toNonIndexed():g);
  const merged=mergeGeometries(norm);
  if(!merged)throw new Error('Cabin detail geometry could not be merged');
  for(const g of new Set([...parts,...norm]))g.dispose();
  const mesh=new THREE.Mesh(merged,material);
  mesh.receiveShadow=true;
  return mesh;
}

/** Irregular quarried block with rounded edges, gently worn faces and variations. */
export function makeStoneBlock(w:number,h:number,d:number,x:number,y:number,z:number,seed:number,soot=false):THREE.BufferGeometry{
  const g=new RoundedBoxGeometry(w,h,d,2,Math.min(.018,w*.15,h*.16,d*.18));
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
    pos.setXYZ(i,
      a+.010*Math.sin(b*31+seed)*Math.cos(c*17+seed),
      b+.008*Math.sin(a*24+seed*.8)*Math.cos(c*15+seed),
      c+.008*Math.sin(a*30+b*25+seed));
  }
  // Existing rounded-box normals retain smooth edge lighting. Micro relief
  // is provided by the shared normal map rather than expensive tessellation.
  const shade=.77+hash(seed,2,7)*.27;
  const tint=new THREE.Color(soot?'#62564d':'#ccc3b2').multiplyScalar(shade);
  tintGeometry(g,tint);
  g.rotateZ((hash(seed,4,8)-.5)*.045);
  g.translate(x,y,z);
  return g;
}

/** Masonry arch: real wedge-shaped voussoirs separated by recessed mortar. */
export function makeArchWedge(a:number,b:number,inner:number,outer:number,cy:number,depth:number,seed:number):THREE.BufferGeometry{
  const shape=new THREE.Shape();
  const point=(r:number,t:number)=>new THREE.Vector2(Math.cos(t)*r,cy+Math.sin(t)*r);
  const i0=point(inner,a),i1=point(inner,b),o0=point(outer,a);
  shape.moveTo(i0.x,i0.y);shape.lineTo(o0.x,o0.y);
  const subdivisions=4;
  for(let k=1;k<=subdivisions;k++){
    const p=point(outer,THREE.MathUtils.lerp(a,b,k/subdivisions));shape.lineTo(p.x,p.y);
  }
  shape.lineTo(i1.x,i1.y);
  for(let k=1;k<=subdivisions;k++){
    const p=point(inner,THREE.MathUtils.lerp(b,a,k/subdivisions));shape.lineTo(p.x,p.y);
  }
  shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.0075,bevelSize:.0075,bevelSegments:2,steps:1,curveSegments:4});
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3+seed*.17,uv.getY(i)*3);
  tintGeometry(g,new THREE.Color('#d1c7b5').multiplyScalar(.80+hash(seed,5,6)*.24));
  // Soot darkens the interior curved faces but not the masonry facade.
  const pos=g.attributes.position,col=g.attributes.color;
  for(let i=0;i<pos.count;i++){
    const r=Math.hypot(pos.getX(i),pos.getY(i)-cy);
    const interior=THREE.MathUtils.smoothstep(pos.getZ(i),depth-.07,depth);
    const innerShade=.48+.52*Math.max(interior,THREE.MathUtils.smoothstep(r,inner+.006,inner+.065));
    col.setXYZ(i,col.getX(i)*innerShade,col.getY(i)*innerShade,col.getZ(i)*innerShade);
  }
  g.translate(0,0,.115+(hash(seed,8,2)-.5)*.012);
  return g;
}

/** Warm studio-style timber beam curving around the book nook. */
export function makeBentTimber(points:THREE.Vector3[],r0:number,r1:number,material:THREE.Material,seed:number):THREE.Mesh{
  const path=new THREE.CatmullRomCurve3(points);
  const geo=new THREE.TubeGeometry(path,34,1,10,false);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=Math.floor(i/11)/34;
    const p=path.getPointAt(u);
    const x=pos.getX(i)-p.x,y=pos.getY(i)-p.y,z=pos.getZ(i)-p.z;
    const radius=THREE.MathUtils.lerp(r0,r1,u)*(1+.085*Math.sin(i%11*2.2+u*18+seed));
    pos.setXYZ(i,p.x+x*radius,p.y+y*radius,p.z+z*radius);
  }
  geo.computeVertexNormals();
  // TubeGeometry u follows the length; bark fibers in the texture follow v.
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i));
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

/** Small ceramic bottle with actual lip and foot, not a flat image. */
export function makeCeramicBottle(r:number,h:number,color:string,variant:number):THREE.Mesh{
  const profile=[[0,0],[r*.67,0],[r*.83,h*.035],[r,h*.19],[r*.95,h*.53],
    [r*.70,h*.68],[r*.38,h*.76],[r*.30,h*.92],[r*.40,h*.95],[r*.40,h],[r*.28,h],[r*.24,h*.94],[0,h*.91]];
  const g=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),28);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),theta=Math.atan2(z,x);
    const k=1+.025*Math.sin(theta*4+variant)+.012*Math.cos(theta*7+variant*3);
    pos.setXYZ(i,x*k,pos.getY(i),z*k);
  }
  g.computeVertexNormals();
  const mat=new THREE.MeshPhysicalNodeMaterial({color:new THREE.Color(color),roughness:.49,clearcoat:.32,clearcoatRoughness:.35});
  const mesh=new THREE.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

/** Stems and compact dried leaves for bundles. Two geometry batches in total. */
export function makeHangingHerbs(length:number,seed:number):THREE.Group{
  const group=new THREE.Group(),stems:THREE.BufferGeometry[]=[],leaves:THREE.BufferGeometry[]=[];
  for(let i=0;i<8;i++){
    const a=i*2.39996+seed;
    const end=new THREE.Vector3(Math.cos(a)*(.035+hash(i,seed,8)*.04),-length*(.78+hash(i,seed,9)*.22),Math.sin(a)*.045);
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.cos(a)*.007,0,Math.sin(a)*.007),
      new THREE.Vector3(end.x*.25,end.y*.55,end.z*.4),end);
    stems.push(new THREE.TubeGeometry(curve,8,.0018,4,false));
    for(let n=0;n<6;n++){
      const t=.35+n*.11,p=curve.getPoint(t),ang=a+n*2.4;
      const leaf=new THREE.SphereGeometry(1,6,4);
      leaf.scale(.009,.021*(.7+hash(i,n,seed)*.5),.0025);
      leaf.rotateZ(Math.cos(ang)*.6);leaf.rotateX(Math.sin(ang)*.7);
      leaf.translate(p.x+Math.cos(ang)*.009,p.y-.008,p.z+Math.sin(ang)*.009);
      tintGeometry(leaf,new THREE.Color(seed%2?'#b9a17c':'#81865a').multiplyScalar(.68+hash(n,i,3)*.35));
      leaves.push(leaf);
    }
  }
  const stemMat=new THREE.MeshStandardNodeMaterial({color:'#82704e',roughness:1});
  const leafMat=new THREE.MeshStandardNodeMaterial({color:0xffffff,vertexColors:true,roughness:.95});
  group.add(mergeArtBatch(stems,stemMat),mergeArtBatch(leaves,leafMat));
  return group;
}

/** Neutralize the blue textile scan before applying the intended moss hue. */
export function neutralizeTextile(source:THREE.Texture):THREE.Texture{
  const image=source.image as HTMLImageElement;
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d')!;
  ctx.filter='grayscale(1)';ctx.drawImage(image,0,0);
  const result=new THREE.CanvasTexture(canvas);result.colorSpace=THREE.SRGBColorSpace;
  result.wrapS=source.wrapS;result.wrapT=source.wrapT;
  result.repeat.copy(source.repeat);result.anisotropy=source.anisotropy;
  return result;
}

/** Trimmed linen fringe, a single batch of thread ribbons. */
export function makeLinenFringe():THREE.Mesh{
  const parts:THREE.BufferGeometry[]=[];
  for(const side of [-1,1]){
    for(let i=0;i<165;i++){
      const z=-.373+i*.00445,span=.010+hash(i,side,9)*.009;
      const p=new THREE.Vector3(side*.518,.0019,z);
      const q=new THREE.Vector3(side*(.518+span),.0014+hash(i,side,3)*.0004,z+(hash(i,side,2)-.5)*.004);
      const geo=new THREE.BufferGeometry();
      const ww=.00075;
      geo.setAttribute('position',new THREE.Float32BufferAttribute([p.x,p.y,p.z-ww,p.x,p.y,p.z+ww,q.x,q.y,q.z-ww,q.x,q.y,q.z+ww],3));
      geo.setIndex([0,2,1,1,2,3]);geo.computeVertexNormals();
      geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,1,1,0,1,1],2));
      tintGeometry(geo,new THREE.Color('#a69b72').multiplyScalar(.62+hash(i,side,7)*.30));
      parts.push(geo);
    }
  }
  return mergeArtBatch(parts,new THREE.MeshStandardNodeMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));
}

/** A sprig of sage and three dry flower spikes laid on the unused right
 * margin of the nine-card runner. Folded blades and their veins share one
 * opaque batch, including the stems and tiny flower calyces. */
export function makeTableHerbs():THREE.Mesh{
  const parts:THREE.BufferGeometry[]=[];
  const V=THREE.Vector3;
  const stem=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,r:number,color:string)=>{
    const curve=new THREE.QuadraticBezierCurve3(a,b,c);
    const tube=new THREE.TubeGeometry(curve,10,r,5,false);
    tintGeometry(tube,new THREE.Color(color));parts.push(tube);return curve;
  };
  const branch=stem(new V(.337,.006,.192),new V(.269,.009,.165),new V(.186,.007,.077),.0014,'#856141');
  for(let n=0;n<11;n++){
    const p=branch.getPoint(.16+n*.074);
    const angle=-2.42+(n%2?1:-1)*(.59+hash(n,4,0)*.62);
    const length=.026+.026*hash(n,7,0),width=.006+.005*hash(n,9,0);
    const blade=new THREE.PlaneGeometry(1,1,6,12);
    const pos=blade.attributes.position,uv=blade.attributes.uv;
    const rgb=new Float32Array(pos.count*3);
    const tone=new THREE.Color(n%3===0?'#99a16e':'#788154').multiplyScalar(.73+.32*hash(n,1,7));
    for(let i=0;i<pos.count;i++){
      const s=uv.getX(i)*2-1,t=uv.getY(i),arch=Math.sin(Math.PI*t);
      const side=s*width*Math.pow(arch,.72)*(1+.045*Math.sin(t*37+n));
      const rise=arch*(.004+.005*hash(n,1,8)+Math.abs(s)*.003+s*.0016*Math.cos(n+t*4));
      pos.setXYZ(i,p.x+length*t*Math.cos(angle)-side*Math.sin(angle),
        p.y*(1-t)+.003*t+rise,p.z+length*t*Math.sin(angle)+side*Math.cos(angle));
      const vein=(Math.abs(s)<.01?.26:0)+.07*Math.sin((t-Math.abs(s)*.14)*42);
      const value=.70+.28*t+vein+.08*s;
      rgb.set([tone.r*value,tone.g*value,tone.b*value],3*i);
    }
    blade.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    blade.computeVertexNormals();parts.push(blade);
  }
  for(let k=0;k<3;k++){
    const top=new V(.164+.025*k,.014+.005*k,.126-.048*k);
    const flower=stem(new V(.328,.008,.176+k*.005),new V(.237,.020,.132-k*.025),top,.00085,'#958056');
    for(let n=0;n<24;n++){
      const t=.69+.31*n/23,angle=n*2.399+k;
      const p=flower.getPoint(t),r=.0029*(1-.48*(t-.69)/.31);
      const bud=new THREE.IcosahedronGeometry(r,0);
      bud.scale(1.48,.81,.87).rotateY(-.74+k*.28);
      bud.translate(p.x,p.y+Math.cos(angle)*r,p.z+Math.sin(angle)*r);
      tintGeometry(bud,new THREE.Color(n%4?'#85617c':'#d7adab').multiplyScalar(.72+.49*hash(n,2,k)));
      parts.push(bud);
    }
  }
  const sprig=mergeArtBatch(parts,new THREE.MeshStandardNodeMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:.89,
  }));
  sprig.name='Cabin.tableHerbs';sprig.castShadow=true;
  return sprig;
}
