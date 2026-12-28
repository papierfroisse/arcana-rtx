/**
 * Squiky's visible coat: many small soft feathers hinged on the skin.
 *
 * Photographs of the real bird show a matte body whose contour is never a
 * clean line: barbs stick out of the silhouette and the neck is ruffled.
 * Each feather is one instanced card. Its root, normal and direction are read
 * back from the deformed skin, so the coat follows every pose without a
 * second deformation; the card itself is bent in the vertex shader.
 */
import * as THREE from 'three/webgpu';
import {
  diffuseColor,float,instancedBufferAttribute,instancedDynamicBufferAttribute,normalView,
  positionViewDirection,sheen,sheenRoughness,texture,transformNormalToView,uv as uvAttribute,varying,vec2,vec3,
} from 'three/tsl';

type Lighting={sheen:boolean;sheenSpecularDirect:any;direct(input:{lightDirection:any;lightColor:any;reflectedLight:any},builder:unknown):void};

/** Charlie sheen as in three, except that its visibility term stays finite. */
function safeSheen(lightDirection:any):any{
  const nl=normalView.dot(lightDirection).saturate(),nv=normalView.dot(positionViewDirection).saturate();
  const nh=normalView.dot(lightDirection.add(positionViewDirection).normalize()).saturate();
  const inv=float(1).div(sheenRoughness.mul(sheenRoughness));
  const lobe=inv.add(2).mul(nh.mul(nh).oneMinus().max(.0078125).pow(inv.mul(.5))).div(2*Math.PI);
  return sheen.mul(lobe).div(nl.add(nv).sub(nl.mul(nv)).max(.05).mul(4));
}

/**
 * Matte keratin. Light wraps around the soft plumage and leaks through the
 * thin barbs at the contour, so a white bird lit from behind has no hard
 * terminator. Self-shadowing is replaced by the occlusion in vertex colours.
 */
export class PlumageMaterial extends THREE.MeshPhysicalNodeMaterial {
  setupLightingModel():any{
    const model=(super.setupLightingModel as ()=>Lighting)();
    const direct=model.direct.bind(model);
    model.direct=(input,builder)=>{
      const {lightDirection,lightColor,reflectedLight}=input;
      const ndl=normalView.dot(lightDirection);
      const wrapped=ndl.add(.62).div(1.62).saturate();
      const soft=wrapped.mul(wrapped).mul(.80).sub(ndl.saturate()).max(0);
      const rim=float(1).sub(normalView.dot(positionViewDirection).saturate());
      const through=positionViewDirection.dot(lightDirection.negate()).saturate().mul(rim.mul(rim)).mul(.55);
      reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(soft.add(through)).mul(1/Math.PI));
      // three's own sheen divides by zero where a surface faces neither the
      // light nor the lens: such a feather came out pure black.
      const silky=model.sheen;
      model.sheen=false;direct(input,builder);model.sheen=silky;
      if(silky)model.sheenSpecularDirect.addAssign(lightColor.mul(ndl.saturate()).mul(safeSheen(lightDirection)));
    };
    return model;
  }
}

const SIZE=128;
let pixels:Uint8Array|undefined;
/** R: vane tone, A: silhouette with uneven, slightly open barbs. Root at v=0. */
function featherPixels():Uint8Array{
  if(pixels)return pixels;
  const data=new Uint8Array(SIZE*SIZE*4);
  const noise=(n:number)=>{const f=Math.sin(n*127.1+11.7)*43758.5453;return f-Math.floor(f);};
  const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const t=(y+.5)/SIZE,s=(x+.5)/SIZE*2-1,edge=Math.abs(s);
    // Barbs leave the shaft at an angle: constant along t - .42|s|.
    const b=(t-.42*edge)*34+(s<0?71:0),k=Math.floor(b),f=b-k;
    const reach=noise(k)*(1-f)+noise(k+1)*f;
    const outline=Math.min(1,(t+.02)/.30)**.55*Math.sqrt(Math.max(0,1-Math.max(0,(t-.52)/.48)**2.3));
    const limit=outline*(.99-.24*reach);
    const gap=smooth(.50,1,edge/Math.max(.02,limit))*(.5+.5*Math.cos(2*Math.PI*b))*.55;
    const alpha=(1-smooth(limit-.13,limit+.01,edge))*(1-gap);
    const barb=.5+.5*Math.cos(2*Math.PI*b*2);
    const shaft=Math.exp(-((s/.045)**2))*(1-t);
    const tone=.955+.035*barb-.05*shaft;
    const i=(y*SIZE+x)*4,c=Math.round(255*tone);
    data.set([c,c,c,Math.round(255*Math.min(1,Math.max(0,alpha)))],i);
  }
  return pixels=data;
}

/** Part of a feather, from its root, whose end rests on the skin. */
const REACH=.8;

export interface Feather {
  root:THREE.Vector3;normal:THREE.Vector3;down:THREE.Vector3;
  length:number;width:number;
  /** Height of the tip above the skin, in metres. */
  lift:number;
  /** Curvature of the skin along and across the feather (1/m). */
  bendAlong:number;bendAcross:number;
  tone:number;
}

function buildCard():THREE.InstancedBufferGeometry{
  const g=new THREE.InstancedBufferGeometry(),p:number[]=[],index:number[]=[];
  const along=3,across=2;
  for(let i=0;i<=along;i++)for(let j=0;j<=across;j++)p.push(j/across*2-1,i/along);
  for(let i=0;i<along;i++)for(let j=0;j<across;j++){
    const k=i*(across+1)+j;index.push(k,k+1,k+across+1,k+1,k+across+2,k+across+1);
  }
  // Card coordinates live in `uv`. Positions stay at the skin origin, so that
  // bounds measured on the CPU are those of the bird, not of a unit card.
  g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(p.length/2*3),3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(p,2));
  g.setIndex(index);
  return g;
}

/** One draw call of feathers. `moving` keeps the frames writable each frame. */
export function buildFeatherMesh(feathers:readonly Feather[],moving:boolean){
  const n=feathers.length;
  const roots=new Float32Array(n*3),normals=new Float32Array(n*3),downs=new Float32Array(n*3);
  const shape=new Float32Array(n*4),bend=new Float32Array(n*3);
  feathers.forEach((f,i)=>{
    f.root.toArray(roots,i*3);f.normal.toArray(normals,i*3);f.down.toArray(downs,i*3);
    shape.set([f.length,f.width,f.lift,f.tone],i*4);
    bend.set([f.bendAlong,f.bendAcross,((i*.618034)%1)*2-1],i*3);
  });
  const attr=(data:Float32Array,size:number,dynamic=false)=>{
    const a=new THREE.InstancedBufferAttribute(data,size);
    if(dynamic)a.setUsage(THREE.DynamicDrawUsage);
    return a;
  };
  const rootAttr=attr(roots,3,moving),normalAttr=attr(normals,3,moving),downAttr=attr(downs,3,moving);
  const node=(a:THREE.InstancedBufferAttribute,type:string,dynamic=false):any=>
    dynamic?instancedDynamicBufferAttribute(a as any,type):instancedBufferAttribute(a as any,type);
  const root=node(rootAttr,'vec3',moving),normal=node(normalAttr,'vec3',moving),down=node(downAttr,'vec3',moving);
  const form=node(attr(shape,4),'vec4'),curve=node(attr(bend,3),'vec3');

  const card=uvAttribute(),x=card.x,t=card.y;
  // `down` aims at the skin under the tip; its length shortens the feather.
  const forward=down.normalize(),side=forward.cross(normal).normalize();
  const l=form.x.mul(t),w=form.y.mul(.5).mul(x);
  // Buried root, tip slightly raised, vane curved like a shallow roof tile.
  const height=form.z.mul(t.mul(t).mul(1.25).sub(.25)).add(form.y.mul(.085).mul(float(1).sub(x.mul(x))).mul(t))
    .add(l.mul(form.x.mul(REACH).sub(l)).mul(curve.x).mul(.5)).sub(w.mul(w).mul(curve.y).mul(.5));
  const twist=curve.z.mul(.16).mul(l);
  const map=new THREE.DataTexture(featherPixels(),SIZE,SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  const uv=varying(vec2(x.mul(.5).add(.5),t));
  const vane=texture(map,uv);
  const material=new PlumageMaterial({roughness:.93,metalness:0,side:THREE.DoubleSide,alphaTest:.42});
  material.alphaToCoverage=true;
  material.positionNode=root.add(down.mul(l)).add(side.mul(w.add(twist))).add(normal.mul(height));
  // Close to the skin normal: the coat shades as one soft volume, with just
  // enough relief for each overlapping tip to be read.
  material.normalNode=varying(transformNormalToView(
    normal.add(side.mul(x.mul(.20).add(curve.z.mul(.08)))).add(forward.mul(t.sub(.45).mul(.26))).normalize())).normalize();
  // Feathers are darker where the next row covers them.
  const cover=t.smoothstep(.05,.75).mul(.11).add(.89);
  const tone=varying(form.w.mul(cover));
  material.colorNode=vec3(1,.988,.965).mul(vane.r).mul(tone);
  material.opacityNode=vane.a;

  const geometry=buildCard();geometry.instanceCount=n;geometry.userData.roots=roots;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;
  return {mesh,roots,normals,downs,flush(){rootAttr.needsUpdate=normalAttr.needsUpdate=downAttr.needsUpdate=true;}};
}

const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(a:number,b:number)=>{const f=Math.sin(a*71.73+b*19.35)*84397.253;return f-Math.floor(f);};
/** Height on the bird (m) → feather length, width and tip lift (m). */
const ZONES=[
  [.000,.0130,.0080,.0024],[.022,.0150,.0095,.0012],[.060,.0150,.0100,.0007],[.090,.0128,.0078,.0010],
  [.110,.0104,.0056,.0019],[.126,.0085,.0046,.0016],[.138,.0062,.0040,.0005],[.170,.0052,.0038,.0003],
] as const;
function zoneAt(y:number):[number,number,number]{
  let i=0;while(i<ZONES.length-2&&ZONES[i+1]![0]<y)i++;
  const a=ZONES[i]!,b=ZONES[i+1]!,t=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])));
  return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)];
}

/** Feathers rooted on a (rows+1)×(columns+1) skin grid whose row 0 is the crown. */
export class PlumageCoat {
  readonly mesh:THREE.Mesh;
  readonly count:number;
  private readonly coat:ReturnType<typeof buildFeatherMesh>;
  private readonly cells:Uint32Array;
  private readonly weights:Float32Array;
  private readonly rest:Float32Array;
  private readonly loose:Float32Array;
  private readonly bellyWeight:Float32Array;
  private readonly skin:THREE.BufferGeometry;
  constructor(skin:THREE.BufferGeometry,columns:number,rows:number,bare:(p:THREE.Vector3)=>boolean,occlusion:(p:THREE.Vector3)=>number,coarse=1){
    this.skin=skin;
    // On a phone she is a few centimetres tall: fewer, larger feathers cover
    // the same skin. Length and width grow together, the tips stay as low.
    const zone=(y:number):[number,number,number]=>{const [l,w,h]=zoneAt(y);return [l*coarse,w*coarse,h];};
    const pos=skin.attributes.position!,nor=skin.attributes.normal!,stride=columns+1;
    const at=(out:THREE.Vector3,source:THREE.BufferAttribute|THREE.InterleavedBufferAttribute,r:number,c:number)=>{
      const r0=Math.min(rows-1,Math.max(0,Math.floor(r))),c0=((Math.floor(c)%columns)+columns)%columns,fr=r-r0,fc=c-Math.floor(c),i=r0*stride+c0;
      const get=(k:number,axis:number)=>source.getComponent(k,axis);
      const v=[0,1,2].map(a=>mix(mix(get(i,a),get(i+1,a),fc),mix(get(i+stride,a),get(i+stride+1,a),fc),fr));
      return out.set(v[0]!,v[1]!,v[2]!);
    };
    const feathers:Feather[]=[],cells:number[]=[],weights:number[]=[],rest:number[]=[],loose:number[]=[],bellyWeight:number[]=[];
    const p=new THREE.Vector3(),q=new THREE.Vector3(),q2=new THREE.Vector3(),n=new THREE.Vector3(),n2=new THREE.Vector3();
    let ring=0;
    for(let r=.6;r<rows-.6;ring++){
      // Mean arc length of one grid row and of the ring at this height.
      let arc=0,around=0;
      for(let c=0;c<columns;c+=4){arc+=at(p,pos,r,c).distanceTo(at(q,pos,Math.min(rows,r+.25),c))*4*4/columns;}
      at(q,pos,r,0);for(let c=1;c<=columns;c++){around+=at(p,pos,r,c).distanceTo(q);q.copy(p);}
      const [L,W]=zone(at(p,pos,r,columns/4).y);
      const count=Math.max(6,Math.round(around/(W*.60)));
      for(let k=0;k<count;k++){
        const h=hash(ring,k),h2=hash(ring+3.1,k),h3=hash(k,ring+9.7);
        const c=((k+.5*(ring%2)+(h-.5)*.55)/count*columns+columns)%columns;
        const rr=Math.min(rows-.55,Math.max(.4,r+(h2-.5)*.56*L/arc));
        at(p,pos,rr,c);if(bare(p))continue;
        at(n,nor,rr,c).normalize();
        const [len,width,lift]=zone(p.y);
        // Over the forehead feathers run back from the bill, not down to it.
        const forehead=p.y>.1435&&n.z>.25&&Math.abs(n.x)<.72;
        const sign=forehead?-1:1;
        const ahead=Math.min(rows,Math.max(0,rr+sign*len*REACH/arc));
        at(q,pos,ahead,c);at(n2,nor,ahead,c).normalize();
        const down=q.clone().sub(p);const travelled=Math.max(.0005,down.length());
        down.normalize();
        // Signed: the nape and the throat are hollow, feathers must dip into them.
        const hollow=n2.clone().sub(n).dot(down)<0?-1:1;
        const bendAlong=Math.min(90,Math.max(-70,hollow*2*Math.asin(Math.min(1,n.distanceTo(n2)/2))/travelled));
        at(q2,pos,rr,c+columns*.03);
        const radius=Math.max(.008,q2.distanceTo(p)/(2*Math.PI*.03));
        const size=.84+.34*h3;
        feathers.push({root:p.clone(),normal:n.clone(),down,length:len*size,width:width*(.88+.26*h),
          lift:lift*(.45+1.15*h2*h2),bendAlong,bendAcross:Math.min(90,.8/radius),
          tone:occlusion(p)*(.965+.035*h3)});
        const c0=Math.floor(c),r0=Math.min(rows-1,Math.floor(rr)),r1=Math.min(rows-1,Math.floor(ahead));
        cells.push(r0*stride+c0,r1*stride+c0);weights.push(rr-r0,c-c0,ahead-r1);rest.push(travelled);
        // Bind the wave to the resting skin, so bowing cannot move the
        // collar onto the chest. Neighbouring tips differ a little in stiffness.
        loose.push((1-step(.118,.137,p.y))*(.80+.20*h3));
        bellyWeight.push(1-step(.038,.115,p.y+.006*(h-.5)));
      }
      r+=Math.max(.16,L*.40/arc);
    }
    this.count=feathers.length;
    this.cells=new Uint32Array(cells);this.weights=new Float32Array(weights);this.rest=new Float32Array(rest);this.loose=new Float32Array(loose);
    this.bellyWeight=new Float32Array(bellyWeight);
    this.stride=stride;
    this.coat=buildFeatherMesh(feathers,true);
    this.mesh=this.coat.mesh;this.mesh.name='Squiky.softCoat';
  }
  private readonly stride:number;
  /** Read the frames back from the deformed skin. `ruffle` raises the vanes. */
  follow(ruffle=0,bellyRuffle=ruffle):void{
    const P=this.skin.attributes.position!.array,N=this.skin.attributes.normal!.array,{roots,normals,downs}=this.coat,s=this.stride;
    for(let i=0;i<this.count;i++){
      const a=this.cells[i*2]!*3,b=a+3,c=a+s*3,d=c+3,e=this.cells[i*2+1]!*3,g=e+s*3,k=i*3;
      const fr=this.weights[k]!,fc=this.weights[k+1]!,fe=this.weights[k+2]!;
      const wa=(1-fr)*(1-fc),wb=(1-fr)*fc,wc=fr*(1-fc),wd=fr*fc,ea=(1-fe)*(1-fc),eb=(1-fe)*fc,ec=fe*(1-fc),ed=fe*fc;
      for(let axis=0;axis<3;axis++){
        const root=P[a+axis]!*wa+P[b+axis]!*wb+P[c+axis]!*wc+P[d+axis]!*wd;
        roots[k+axis]=root;
        normals[k+axis]=N[a+axis]!*wa+N[b+axis]!*wb+N[c+axis]!*wc+N[d+axis]!*wd;
        downs[k+axis]=P[e+axis]!*ea+P[e+3+axis]!*eb+P[g+axis]!*ec+P[g+3+axis]!*ed-root;
      }
      let nx=normals[k]!,ny=normals[k+1]!,nz=normals[k+2]!,dx=downs[k]!,dy=downs[k+1]!,dz=downs[k+2]!;
      let m=1/(Math.hypot(nx,ny,nz)||1);nx*=m;ny*=m;nz*=m;
      // Where the neck folds, the skin ahead comes closer: the feather slides
      // under its neighbours instead of standing out like a collar.
      const span=Math.hypot(dx,dy,dz)||1e-6,tx=P[c]!-P[a]!,ty=P[c+1]!-P[a+1]!,tz=P[c+2]!-P[a+2]!;
      const agree=Math.abs(dx*tx+dy*ty+dz*tz)/(span*(Math.hypot(tx,ty,tz)||1e-6));
      const facing=Math.abs(dx*nx+dy*ny+dz*nz)/span;
      const scale=Math.min(1,Math.max(.25,Math.min(span/this.rest[i]!,1.25*agree,1.7-1.6*facing)));
      const open=mix(ruffle,bellyRuffle,this.bellyWeight[i]!)*.30*this.loose[i]!;
      m=1/span;dx=dx*m+nx*open;dy=dy*m+ny*open;dz=dz*m+nz*open;
      m=1/(Math.hypot(dx,dy,dz)||1);dx*=m;dy*=m;dz*=m;
      const along=dx*nx+dy*ny+dz*nz;nx-=along*dx;ny-=along*dy;nz-=along*dz;
      m=1/(Math.hypot(nx,ny,nz)||1);
      normals[k]=nx*m;normals[k+1]=ny*m;normals[k+2]=nz*m;
      downs[k]=dx*scale;downs[k+1]=dy*scale;downs[k+2]=dz*scale;
    }
    this.coat.flush();
  }
}
