import * as THREE from 'three';
import type {CardMetrics} from './TableLayout.ts';

export const cardCornerRadius=(width:number)=>Math.min(.0024,width*.036);

/** Rounded, paper-thin card. Subdivided faces retain the TSL flex and the
 * top/bottom UV orientation of Three.BoxGeometry. Material 2 is recto,
 * 3 is verso, 0 is the exposed cardstock edge.
 * A reversed card has its recto upside down under the same verso: lying face
 * down it looks like the others, and the same turn reveals it reversed. */
export function buildCardGeometry(m:CardMetrics,reversed=false,across=10,along=16):THREE.BufferGeometry{
  const {width:w,height:h,thickness:t}=m,r=cardCornerRadius(w);
  const axis=(size:number,segments:number)=>{
    const a=-size/2,b=size/2,start=a+r,end=b-r;
    return [a,a+r*.22,a+r*.58,...Array.from({length:segments+1},(_,i)=>start+(end-start)*i/segments),
      b-r*.58,b-r*.22,b];
  };
  const xs=axis(w,across),zs=axis(h,along),cols=xs.length,rows=zs.length;
  const round=(x:number,z:number)=>{
    const cx=THREE.MathUtils.clamp(x,-w/2+r,w/2-r),cz=THREE.MathUtils.clamp(z,-h/2+r,h/2-r);
    const dx=x-cx,dz=z-cz,n=Math.hypot(dx,dz);
    return n>r?[cx+dx*r/n,cz+dz*r/n]:[x,z];
  };
  const p:number[]=[],n:number[]=[],uv:number[]=[],indices:number[]=[];
  const geometry=new THREE.BufferGeometry();
  for(const sign of [1,-1]){
    const vertex=p.length/3,groupStart=indices.length;
    for(const z of zs)for(const x of xs){
      const [rx,rz]=round(x,z) as [number,number];
      p.push(rx,sign*t*.5,rz);n.push(0,sign,0);
      const turn=reversed&&sign===1?-1:1;
      uv.push(turn*rx/w+.5,.5-turn*sign*rz/h);
    }
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
      const a=vertex+j*cols+i,b=a+1,c=a+cols,d=c+1;
      if(sign===1)indices.push(a,c,b,b,c,d);
      else indices.push(a,b,c,b,d,c);
    }
    geometry.addGroup(groupStart,indices.length-groupStart,sign===1?2:3);
  }
  const boundary:[number,number][]=[];
  for(let i=0;i<cols-1;i++)boundary.push(round(xs[i]!,zs[0]!) as [number,number]);
  for(let j=0;j<rows-1;j++)boundary.push(round(xs[cols-1]!,zs[j]!) as [number,number]);
  for(let i=cols-1;i>0;i--)boundary.push(round(xs[i]!,zs[rows-1]!) as [number,number]);
  for(let j=rows-1;j>0;j--)boundary.push(round(xs[0]!,zs[j]!) as [number,number]);
  const start=p.length/3,groupStart=indices.length;
  for(let i=0;i<boundary.length;i++){
    const [x,z]=boundary[i]!,prev=boundary[(i-1+boundary.length)%boundary.length]!,next=boundary[(i+1)%boundary.length]!;
    const dx=next[0]-prev[0],dz=next[1]-prev[1],l=Math.hypot(dx,dz)||1;
    p.push(x,t*.5,z,x,-t*.5,z);n.push(dz/l,0,-dx/l,dz/l,0,-dx/l);
    uv.push(i/boundary.length,1,i/boundary.length,0);
    const a=start+i*2,b=start+((i+1)%boundary.length)*2;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  geometry.addGroup(groupStart,indices.length-groupStart,0);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}
